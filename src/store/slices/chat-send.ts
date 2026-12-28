import type { StateCreator } from 'zustand';

import { clearedChat } from '@/chat/card-greeting';
import type { CommandNote } from '@/chat/command-note';
import {
  PANE_COMMANDS,
  parseChatCommand,
  purgeChat,
  unknownCommandOf,
  unpurgeChat,
  withCommandNote,
} from '@/chat/commands';
import { appendTurn, isStreaming, regenerate, retry, rollback, writeReply } from '@/chat/edit';
import { startReading } from '@/chat/edit-calls';
import { canResumeRounds, resumeRounds } from '@/chat/tool-rounds';
import type { Chat } from '@/chat/types';
import { newShortId } from '@/lib/id';
import { omitKey } from '@/lib/own-key';
import { currentDraftFit } from '@/store/chat/draft-fit';
import { endedRounds } from '@/store/chat/pane-rounds';
import { abortStream, createChatStream } from '@/store/slices/chat-stream';
import { useChatMemoryStore } from '@/store/use-chat-memory-store';
import type { ChatState } from '@/store/use-chat-store';
import { useChatSummaryStore } from '@/store/use-chat-summary-store';

type ChatSendActions = Pick<
  ChatState,
  | 'send'
  | 'regenerate'
  | 'retry'
  | 'writeReply'
  | 'unpurge'
  | 'approveRead'
  | 'continueRounds'
  | 'endRounds'
  | 'rollback'
  | 'stop'
  | 'clear'
>;

type SentDraftPatch = Pick<
  ChatState,
  'drafts' | 'draftAttachments' | 'attachErrors' | 'loreDrafts'
>;

export const createChatSendSlice: StateCreator<ChatState, [], [], ChatSendActions> = (set, get) => {
  const { change, start, sendable, continueRounds } = createChatStream(set, get);
  return {
    send: (chatId) => {
      if (runCommand(get, change, chatId)) return;
      const sending = sendable(chatId);
      const chat = sending === null ? null : endedRounds(sending);
      const text = get().drafts[chatId] ?? '';
      const attachments = get().draftAttachments[chatId] ?? [];
      if ((text.trim().length === 0 && attachments.length === 0) || chat === null) return;
      if (attachments.length > 0) {
        if (currentDraftFit(chatId, chat, { text, attachments }).kind === 'blocked') return;
      }
      set(sentDraftPatch(get(), chatId));
      useChatMemoryStore.getState().clearFailure(chatId);
      const turn = { text, userId: newShortId(), assistantId: newShortId(), attachments };
      start(chatId, appendTurn(chat, turn));
    },

    regenerate: (chatId) => {
      const chat = sendable(chatId);
      if (chat === null) return;
      const draft = get().drafts[chatId] ?? '';
      const next = regenerate(chat, draft);
      if (next !== null && draft.trim().length > 0) {
        set({
          drafts: { ...get().drafts, [chatId]: '' },
          loreDrafts: { ...get().loreDrafts, [chatId]: '' },
        });
      }
      start(chatId, next);
    },

    retry: (chatId) => {
      const chat = sendable(chatId);
      if (chat === null) return;
      start(chatId, canResumeRounds(chat) ? resumeRounds(chat) : retry(chat));
    },

    continueRounds: (chatId) => {
      if (sendable(chatId) !== null) continueRounds(chatId);
    },

    endRounds: (chatId) => {
      const chat = get().chats[chatId];
      if (chat !== undefined && !isStreaming(chat)) change(chatId, endedRounds(chat));
    },

    unpurge: (chatId) => {
      const chat = get().chats[chatId];
      if (chat !== undefined) change(chatId, unpurgeChat(chat));
    },

    writeReply: (chatId) => {
      const chat = sendable(chatId);
      if (chat !== null) start(chatId, writeReply(chat));
    },

    approveRead: (chatId, messageId, callId) => {
      const chat = sendable(chatId);
      if (chat !== null) start(chatId, startReading(chat, messageId, callId));
    },

    rollback: (chatId, messageId) => {
      const chat = get().chats[chatId];
      const back = chat === undefined ? null : rollback(chat, messageId);
      if (back === null) return;
      change(chatId, back.chat);
      get().setDraft(chatId, back.content);
      set({
        draftAttachments:
          back.attachments.length === 0
            ? omitKey(get().draftAttachments, chatId)
            : { ...get().draftAttachments, [chatId]: back.attachments },
      });
    },

    stop: (chatId) => abortStream(chatId),

    clear: (chatId) => {
      const chat = get().chats[chatId];
      if (chat !== undefined && !isStreaming(chat)) change(chatId, clearedChat(chat, newShortId));
    },
  };
};

function sentDraftPatch(state: ChatState, chatId: string): SentDraftPatch {
  return {
    drafts: { ...state.drafts, [chatId]: '' },
    draftAttachments: omitKey(state.draftAttachments, chatId),
    attachErrors: omitKey(state.attachErrors, chatId),
    loreDrafts: { ...state.loreDrafts, [chatId]: '' },
  };
}

function runCommand(
  get: () => ChatState,
  change: (chatId: string, next: Chat | null) => boolean,
  chatId: string,
): boolean {
  const draft = get().drafts[chatId] ?? '';
  const parsed = parseChatCommand(draft);
  const chat = get().chats[chatId];
  if (chat === undefined || isStreaming(chat)) return false;
  if (chat.workflowTabId !== undefined) {
    return parsed?.command === 'clear' || unknownCommandOf(draft, PANE_COMMANDS) !== null;
  }
  if (parsed === null) return unknownCommandOf(draft) !== null;
  if ((get().draftAttachments[chatId] ?? []).length > 0) return false;
  if (parsed.command === 'clear') return true;
  get().setDraft(chatId, parsed.command === 'purge' ? parsed.argument : '');
  if (parsed.command === 'compact') {
    compactWithNote(get, chatId, parsed.argument);
    return true;
  }
  if (parsed.command === 'remember') {
    const request = { kind: 'command', text: parsed.argument } as const;
    void useChatMemoryStore.getState().remember(chatId, request);
    return true;
  }
  change(chatId, purgeChat(chat));
  return parsed.argument.length === 0;
}

function compactWithNote(get: () => ChatState, chatId: string, request: string): void {
  const afterId = get().chats[chatId]?.messages.at(-1)?.id ?? null;
  void useChatSummaryStore
    .getState()
    .summarize(chatId, request)
    .then((outcome) => {
      const current = get().chats[chatId];
      if (current === undefined || outcome.kind === 'skipped') return;
      const note: CommandNote =
        outcome.kind === 'done'
          ? { kind: 'compacted', afterId, from: outcome.from, to: outcome.to }
          : { kind: 'nothing-to-compact', afterId };
      get().update(chatId, { commandNotes: withCommandNote(current, note).commandNotes });
    });
}
