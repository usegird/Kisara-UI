import type { StateCreator } from 'zustand';

import { changesLorePreview } from '@/chat/chat-sources';
import { omitKey } from '@/lib/own-key';
import { refreshLoreDraft } from '@/store/slices/chat-kit';
import type { ChatState } from '@/store/use-chat-store';

type ChatDraftActions = Pick<
  ChatState,
  | 'setDraft'
  | 'addDraftAttachments'
  | 'setAttachErrors'
  | 'removeDraftAttachment'
  | 'replaceDraftAttachment'
>;

export const createChatDraftSlice: StateCreator<ChatState, [], [], ChatDraftActions> = (
  set,
  get,
) => ({
  setDraft: (chatId, text) => {
    const previous = get().drafts[chatId] ?? '';
    set({ drafts: { ...get().drafts, [chatId]: text } });
    if (changesLorePreview(previous, text)) refreshLoreDraft(get, set, chatId);
  },

  addDraftAttachments: (chatId, attachments) => {
    const current = get().draftAttachments[chatId] ?? [];
    const next = [...current];
    for (const item of attachments) {
      if (!next.some((known) => known.data === item.data)) next.push(item);
    }
    if (next.length === current.length) return;
    set({ draftAttachments: { ...get().draftAttachments, [chatId]: next } });
  },

  setAttachErrors: (chatId, errors) => {
    const known = get().attachErrors;
    if (errors.length === 0 && known[chatId] === undefined) return;
    set({
      attachErrors: errors.length === 0 ? omitKey(known, chatId) : { ...known, [chatId]: errors },
    });
  },

  removeDraftAttachment: (chatId, index) => {
    const current = get().draftAttachments[chatId] ?? [];
    if (index < 0 || index >= current.length) return;
    const next = current.filter((_, at) => at !== index);
    get().setAttachErrors(chatId, []);
    set({
      draftAttachments:
        next.length === 0
          ? omitKey(get().draftAttachments, chatId)
          : { ...get().draftAttachments, [chatId]: next },
    });
  },

  replaceDraftAttachment: (chatId, from, to) => {
    const current = get().draftAttachments[chatId] ?? [];
    if (!current.includes(from)) return false;
    const next = current.map((item) => (item === from ? to : item));
    set({ draftAttachments: { ...get().draftAttachments, [chatId]: next } });
    return true;
  },
});
