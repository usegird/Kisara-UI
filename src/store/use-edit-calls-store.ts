import { create } from 'zustand';

import type { Dictionary } from '@/chat/dictionary';
import {
  applyEdit,
  editTargetOf,
  type AppliedEdit,
  type EditProposal,
  type EditTarget,
} from '@/chat/prompt-edit';
import { parseEditProposal } from '@/chat/prompt-edit-parse';
import { revertEdit } from '@/chat/prompt-edit-steps';
import type { Candidate, Chat, EditCallRecord } from '@/chat/types';
import { editContextOf, enabledGlobalDictionaries } from '@/store/chat/edit-context';
import { useChatSidePanelStore } from '@/store/use-chat-side-panel-store';
import { useChatStore } from '@/store/use-chat-store';
import { useDictionariesStore } from '@/store/use-dictionaries-store';

type AppliedRecord = Pick<AppliedEdit, 'steps' | 'skips' | 'replaced'>;

interface EditCallsState {
  readonly records: Readonly<Record<string, AppliedRecord>>;
  readonly applyAll: (chatId: string, messageId: string) => void;
  readonly revert: (chatId: string, messageId: string, callId: string) => void;
}

export function editCallKey(chatId: string, messageId: string, callId: string): string {
  return `${chatId}:${messageId}:${callId}`;
}

export const useEditCallsStore = create<EditCallsState>()((set, get) => ({
  records: {},

  applyAll: (chatId, messageId) => {
    const message = useChatStore.getState().chats[chatId]?.messages.find((m) => m.id === messageId);
    const candidate = message?.candidates[message.selected];
    if (candidate === undefined) return;
    const rows = new Set<string>();
    for (const call of candidate.editCalls ?? []) {
      const result = call.state === 'pending' ? applyCall(chatId, candidate, call) : null;
      if (result === null) continue;
      useChatStore.getState().setEditCall(chatId, messageId, call.id, 'applied');
      const { steps, skips, replaced, changedRows } = result;
      const key = editCallKey(chatId, messageId, call.id);
      set({ records: { ...get().records, [key]: { steps, skips, replaced } } });
      changedRows.forEach((row) => rows.add(row));
    }
    if (rows.size > 0) useChatSidePanelStore.getState().requestExpand(chatId, [...rows]);
  },

  revert: (chatId, messageId, callId) => {
    const key = editCallKey(chatId, messageId, callId);
    const record = get().records[key];
    const chat = useChatStore.getState().chats[chatId];
    if (record === undefined || chat === undefined) return;
    const current = editTargetOf(chat, enabledGlobalDictionaries(chat));
    writeTarget(chatId, current, revertEdit(current, record.steps));
    useChatStore.getState().setEditCall(chatId, messageId, callId, 'reverted');
    const rest = { ...get().records };
    delete rest[key];
    set({ records: rest });
  },
}));

export function editCallSkipsOf(
  chat: Chat,
  candidate: Candidate,
  proposal: EditProposal,
): AppliedEdit['skips'] {
  const target = editTargetOf(chat, enabledGlobalDictionaries(chat));
  return applyEdit(target, proposal, editContextOf(chat, itemIdAtOf(candidate))).skips;
}

function applyCall(chatId: string, candidate: Candidate, call: EditCallRecord): AppliedEdit | null {
  const chat = useChatStore.getState().chats[chatId];
  const proposal = parseEditProposal(call.name, call.arguments);
  if (chat === undefined || proposal === null) return null;
  const before = editTargetOf(chat, enabledGlobalDictionaries(chat));
  const result = applyEdit(before, proposal, editContextOf(chat, itemIdAtOf(candidate)));
  if (result.applied === 0) return null;
  writeTarget(chatId, before, result.next);
  return result;
}

function itemIdAtOf(candidate: Candidate): (index: number) => string | null {
  return (index) => candidate.sentItems?.find((item) => item.index === index)?.itemId ?? null;
}

function writeTarget(chatId: string, current: EditTarget, next: EditTarget): void {
  useChatStore.getState().update(chatId, {
    prompt: next.prompt,
    character: next.character,
    lorebooks: next.lorebooks,
  });
  const was = new Map<string, Dictionary>(current.globals.map((book) => [book.id, book]));
  for (const book of next.globals) {
    if (was.get(book.id)?.entries !== book.entries) {
      useDictionariesStore.getState().update(book.id, { entries: book.entries });
    }
  }
}
