import type { StateCreator } from 'zustand';

import { withoutAttachmentData } from '@/chat/attachments';
import { syncedGreeting } from '@/chat/card-greeting';
import { BROWSER_PLACE, EMPTY_CHAT } from '@/chat/types';
import { newShortId } from '@/lib/id';
import { omitKey } from '@/lib/own-key';
import { createChatStream, forgetStream } from '@/store/slices/chat-stream';
import type { ChatState } from '@/store/use-chat-store';

type ChatOpenActions = Pick<
  ChatState,
  | 'add'
  | 'put'
  | 'setPending'
  | 'unload'
  | 'setPlace'
  | 'setSaveState'
  | 'setNearFull'
  | 'update'
  | 'applySummary'
  | 'updatePrompt'
  | 'setChoiceArea'
>;

export const createChatOpenSlice: StateCreator<ChatState, [], [], ChatOpenActions> = (set, get) => {
  const { change } = createChatStream(set, get);
  return {
    add: () => {
      const chatId = newShortId();
      const now = Date.now();
      get().put(chatId, { ...EMPTY_CHAT, createdAt: now, updatedAt: now }, BROWSER_PLACE);
      return chatId;
    },

    put: (chatId, chat, place = BROWSER_PLACE) => {
      const state = get();
      set({
        chats: { ...state.chats, [chatId]: chat },
        places: { ...state.places, [chatId]: place },
        pending: omitKey(state.pending, chatId),
      });
    },

    setPending: (chatId, next) => {
      const state = get();
      set({
        pending:
          next === null ? omitKey(state.pending, chatId) : { ...state.pending, [chatId]: next },
      });
    },

    unload: (chatId) => {
      forgetStream(chatId);
      const state = get();
      set({
        chats: omitKey(state.chats, chatId),
        places: omitKey(state.places, chatId),
        saveStates: omitKey(state.saveStates, chatId),
        pending: omitKey(state.pending, chatId),
        drafts: omitKey(state.drafts, chatId),
        draftAttachments: omitKey(state.draftAttachments, chatId),
        attachErrors: omitKey(state.attachErrors, chatId),
        loreDrafts: omitKey(state.loreDrafts, chatId),
      });
    },

    setPlace: (chatId, place) => set({ places: { ...get().places, [chatId]: place } }),

    setSaveState: (chatId, saveState) => {
      if (get().saveStates[chatId] !== saveState) {
        set({ saveStates: { ...get().saveStates, [chatId]: saveState } });
      }
    },

    setNearFull: (nearFull) => {
      if (get().nearFull !== nearFull) set({ nearFull });
    },

    update: (chatId, patch) => {
      const chat = get().chats[chatId];
      if (chat === undefined) return;
      const next = { ...chat, ...patch };
      const greets = 'character' in patch || 'persona' in patch;
      change(chatId, greets ? { ...next, messages: syncedGreeting(chat, next, newShortId) } : next);
    },

    applySummary: (chatId, summary) => {
      const chat = get().chats[chatId];
      if (chat === undefined) return;
      const messages = withoutAttachmentData(chat.messages, summary.upTo);
      change(chatId, { ...chat, summary, messages });
    },

    updatePrompt: (chatId, edit) => {
      const chat = get().chats[chatId];
      const prompt = chat === undefined ? null : edit(chat.prompt);
      if (chat !== undefined && prompt !== null) change(chatId, { ...chat, prompt });
    },

    setChoiceArea: (chatId, state) => {
      const chat = get().chats[chatId];
      if (chat === undefined || (chat.choiceArea ?? null) === state) return;
      const next = { ...chat, choiceArea: state ?? undefined };
      set({ chats: { ...get().chats, [chatId]: next } });
    },
  };
};
