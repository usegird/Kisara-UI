import { purgeThenSend } from '@/chat/commands';
import { diceResultText, parseDiceRoll, ROLL_DICE_TOOL } from '@/chat/dice-tool';
import { replaceLast, selectedCandidate, withCandidate } from '@/chat/edit';
import { proposalSummaryText } from '@/chat/edit-summary';
import {
  editProposalProblems,
  isEditToolName,
  parseDictionaryRead,
  parseEditProposal,
  parseStartChat,
  READ_DICTIONARY_TOOL,
  START_CHAT_TOOL,
} from '@/chat/prompt-edit-parse';
import { editCallResult } from '@/chat/prompt-edit-tool';
import { continueCandidate } from '@/chat/spent';
import { callId } from '@/chat/tool-calls';
import type { Candidate, Chat, EditCallRecord, EditCallState } from '@/chat/types';

const CONTINUE_GAP = '\n\n';

export function takeEditCalls(chat: Chat): Chat {
  const last = chat.messages.at(-1);
  const candidate = last === undefined ? undefined : selectedCandidate(last);
  const calls = candidate?.toolCalls ?? [];
  if (last?.role !== 'assistant' || candidate === undefined) return chat;
  if (!calls.some((call) => isEditToolName(call.name))) return chat;
  const taken = calls.flatMap((call, index): EditCallRecord[] =>
    isEditToolName(call.name)
      ? [
          {
            id: callId(call, index),
            name: call.name,
            arguments: call.arguments,
            state: readable(call.name, call.arguments) ? 'pending' : 'unreadable',
            ...(call.signature === undefined ? {} : { signature: call.signature }),
            ...(call.name === ROLL_DICE_TOOL ? { at: call.at ?? candidate.content.length } : {}),
          },
        ]
      : [],
  );
  const rest = calls.filter((call) => !isEditToolName(call.name));
  return replaceLast(chat, (message) =>
    withCandidate(message, {
      ...candidate,
      toolCalls: rest.length > 0 ? rest : undefined,
      editCalls: [...(candidate.editCalls ?? []), ...taken],
    }),
  );
}

function readable(name: string, args: string): boolean {
  if (name === ROLL_DICE_TOOL) return parseDiceRoll(args) !== null;
  if (name === READ_DICTIONARY_TOOL) return parseDictionaryRead(args) !== null;
  if (name === START_CHAT_TOOL) return parseStartChat(args) !== null;
  return parseEditProposal(name, args) !== null;
}

export function setEditCallState(
  chat: Chat,
  messageId: string,
  id: string,
  state: EditCallState,
): Chat | null {
  let found = false;
  const messages = chat.messages.map((message) => {
    if (message.id !== messageId) return message;
    const candidates = message.candidates.map((candidate) => {
      const calls = candidate.editCalls;
      if (calls === undefined || !calls.some((call) => call.id === id)) return candidate;
      found = true;
      return {
        ...candidate,
        editCalls: calls.map((call) => (call.id === id ? { ...call, state } : call)),
      };
    });
    return { ...message, candidates };
  });
  return found ? { ...chat, messages } : null;
}

export function startReading(chat: Chat, messageId: string, id: string): Chat | null {
  const last = chat.messages.at(-1);
  const candidate = last === undefined ? undefined : selectedCandidate(last);
  if (last?.id !== messageId || last.role !== 'assistant' || candidate?.end.kind !== 'done') {
    return null;
  }
  const call = candidate.editCalls?.find((item) => item.id === id);
  if (call?.name !== READ_DICTIONARY_TOOL || call.state !== 'pending') return null;
  return resumeLast(
    chat,
    (item) => item.id === id,
    () => ({}),
  );
}

export function resumeLast(
  chat: Chat,
  picks: (call: EditCallRecord) => boolean,
  patch: (call: EditCallRecord) => Partial<EditCallRecord>,
): Chat {
  return replaceLast(chat, (message) => {
    const candidate = selectedCandidate(message);
    if (message.role !== 'assistant' || candidate === undefined) return message;
    const contentFrom = candidate.content.length;
    const content = contentFrom > 0 ? `${candidate.content}${CONTINUE_GAP}` : '';
    const editCalls = (candidate.editCalls ?? []).map((item) =>
      picks(item)
        ? {
            ...item,
            ...patch(item),
            state: 'reading' as const,
            contentFrom,
          }
        : item,
    );
    return withCandidate(message, {
      ...continueCandidate(candidate, content),
      editCalls,
    });
  });
}

export function settleReading(candidate: Candidate): Candidate {
  const calls = candidate.editCalls;
  if (calls === undefined || !calls.some((call) => call.state === 'reading')) return candidate;
  return {
    ...candidate,
    editCalls: calls.map(({ contentFrom, ...call }) => {
      void contentFrom;
      return call.state === 'reading' ? { ...call, state: 'approved' as const } : call;
    }),
  };
}

export function editCallResultText(call: EditCallRecord, read: () => string): string {
  if (call.name === START_CHAT_TOOL) return startResultText(call.state);
  if (call.name === ROLL_DICE_TOOL)
    return diceResultText(parseDiceRoll(call.arguments), call.faces);
  if (call.name !== READ_DICTIONARY_TOOL) {
    const problems = editProposalProblems(call.name, call.arguments);
    if (call.state === 'unreadable') return editCallResult('invalid', problems);
    const { state } = call;
    return editCallResult(
      state === 'applied' || state === 'reverted' ? state : 'pending',
      problems,
    );
  }
  if (call.state === 'unreadable') return editCallResult('invalid');
  switch (call.state) {
    case 'reading':
    case 'approved':
      return read();
    case 'rejected':
      return 'The user declined to share this dictionary.';
    default:
      return 'Waiting for the user to approve the read.';
  }
}

const READ_SHOWN =
  'The entries were shown to you at that time (omitted here). Read again only if you need them.';

export function historyEditCallOf(call: EditCallRecord): {
  readonly id: string;
  readonly name: string;
  readonly arguments: string;
  readonly result: string;
} {
  const base = { id: call.id, name: call.name };
  if (call.name === ROLL_DICE_TOOL) {
    return { ...base, arguments: call.arguments, result: editCallResultText(call, () => '') };
  }
  if (call.name === START_CHAT_TOOL) {
    return { ...base, arguments: call.arguments, result: startResultText(call.state) };
  }
  if (call.name === READ_DICTIONARY_TOOL) {
    const shown = call.state === 'approved' || call.state === 'reading';
    const result = shown ? READ_SHOWN : editCallResultText(call, () => '');
    return { ...base, arguments: call.arguments, result };
  }
  const proposal = parseEditProposal(call.name, call.arguments);
  const problems = editProposalProblems(call.name, call.arguments);
  const result = editCallResultText(call, () => '');
  if (proposal === null || problems.length > 0)
    return { ...base, arguments: call.arguments, result };
  const summary = proposalSummaryText(proposal);
  return {
    ...base,
    arguments: JSON.stringify({ title: proposal.title }),
    result: summary.length === 0 ? result : `${result}\n${summary}`,
  };
}

function startResultText(state: EditCallState): string {
  if (state === 'unreadable') {
    return 'The arguments could not be read. Give the first message in "message".';
  }
  return (
    "Shown as the placeholder of the user's message box with /purge before it. The user can " +
    'press Tab to fill it in, edit it and send it.'
  );
}

export function startProposalOf(chat: Chat | undefined): string | null {
  const last = chat?.messages.at(-1);
  if (last?.role !== 'assistant') return null;
  const calls = selectedCandidate(last)?.editCalls ?? [];
  const call = calls.findLast((item) => item.name === START_CHAT_TOOL);
  const message = call === undefined ? null : parseStartChat(call.arguments);
  return message === null ? null : purgeThenSend(message);
}
