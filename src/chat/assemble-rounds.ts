import { signatureFor, signatureOf, withLeadingSignature } from '@/chat/call-signature';
import { selectedCandidate } from '@/chat/edit';
import { editCallResultText, historyEditCallOf } from '@/chat/edit-calls';
import { sentText, type PromptSources } from '@/chat/macros';
import { sendableArgumentsOf } from '@/chat/tool-arguments';
import { toolResultText } from '@/chat/tool-results';
import type { Candidate, Chat, PromptRole } from '@/chat/types';
import type { ToolCallRequest } from '@/port/llm-port';

export interface PromptPart {
  readonly itemId: string | null;
  readonly role: PromptRole | 'tool';
  readonly content: string;
  readonly toolCalls?: readonly ToolCallRequest[] | undefined;
  readonly signatures?: readonly (string | undefined)[] | undefined;
  readonly toolCallId?: string | undefined;
  readonly images?: readonly string[] | undefined;
}

export interface SentCall {
  readonly id: string;
  readonly name: string;
  readonly arguments: string;
  readonly result: string;
  readonly signature?: string | undefined;
}

export const NOT_RUN = 'Not run: the user stopped here.';

export function receivingRoundParts(chat: Chat, sources: PromptSources): PromptPart[] {
  const last = chat.messages.at(-1);
  const receiving = last === undefined ? undefined : selectedCandidate(last);
  if (last?.role !== 'assistant' || receiving === undefined) return [];
  return roundParts(receiving, sources, false);
}

export function roundParts(
  candidate: Candidate,
  sources: PromptSources,
  brief: boolean,
): PromptPart[] {
  const allowed = sources.allowedScopes;
  let from = 0;
  return (candidate.rounds ?? []).flatMap((round) => {
    const text = candidate.content.slice(from, round.contentTo).trim();
    from = round.contentTo;
    const calls = round.calls.map((call) => {
      const revoked = (call.scopes ?? []).some((scope) => allowed?.includes(scope) === false);
      const short = brief || revoked ? call.brief : undefined;
      return {
        id: call.id,
        name: call.name,
        arguments: short?.arguments ?? call.arguments,
        result: short?.result ?? call.result ?? NOT_RUN,
        signature: signatureFor(call.signature, sources.profileId),
      };
    });
    return callParts(text.length === 0 ? '' : sentText('assistant', text, sources), calls);
  });
}

export function historyCallsOf(
  candidate: Candidate | undefined,
  sources: PromptSources,
): SentCall[] {
  const calls =
    sources.toolHistory === true
      ? callsOf(candidate, sources)
      : (candidate?.editCalls ?? []).map((call) => ({
          ...historyEditCallOf(call),
          signature: signatureFor(call.signature, sources.profileId),
        }));
  const workflowCalls = (candidate?.toolCalls ?? []).map((call) => ({
    signature: signatureFor(call.signature, sources.profileId),
  }));
  return withLeadingSignature(calls, signatureOf(workflowCalls));
}

function callsOf(candidate: Candidate | undefined, sources: PromptSources): SentCall[] {
  const read = sources.editCallResult;
  return [
    ...(candidate?.toolCalls ?? []).map((call) => ({
      ...call,
      result: toolResultText(call.state),
      signature: signatureFor(call.signature, sources.profileId),
    })),
    ...(candidate?.editCalls ?? []).map((call) => ({
      ...call,
      result: read === undefined ? editCallResultText(call, () => '') : read(call),
      signature: signatureFor(call.signature, sources.profileId),
    })),
  ];
}

export function callParts(text: string, calls: readonly SentCall[]): PromptPart[] {
  const toolCalls = calls.map((call): ToolCallRequest => ({
    id: call.id,
    type: 'function',
    function: { name: call.name, arguments: sendableArgumentsOf(call.arguments) },
  }));
  return [
    {
      itemId: null,
      role: 'assistant',
      content: text,
      toolCalls,
      signatures: calls.map((call) => call.signature),
    },
    ...calls.map((call): PromptPart => ({
      itemId: null,
      role: 'tool',
      content: call.result,
      toolCallId: call.id,
    })),
  ];
}
