import { create } from 'zustand';

import type { Attachment } from '@/chat/types';
import type { LlmFailure } from '@/port/llm-port';
import { summarizeDocument } from '@/store/chat/summarize-document';
import { useChatStore } from '@/store/use-chat-store';

type AttachmentSummaryState =
  | { readonly kind: 'running'; readonly progress: number }
  | { readonly kind: 'failed'; readonly failure: LlmFailure };

interface AttachmentSummaryStoreState {
  readonly states: Readonly<Record<string, AttachmentSummaryState>>;
  readonly summarize: (chatId: string) => Promise<void>;
  readonly stop: (chatId: string) => void;
  readonly clearFailure: (chatId: string) => void;
}

const controllers = new Map<string, AbortController>();

export function isSummarizable(item: Attachment): boolean {
  return item.kind === 'text' && item.data !== undefined && item.summarized !== true;
}

export const useAttachmentSummaryStore = create<AttachmentSummaryStoreState>()((set, get) => {
  const put = (chatId: string, state: AttachmentSummaryState | null): void => {
    const states = { ...get().states };
    if (state === null) delete states[chatId];
    else states[chatId] = state;
    set({ states });
  };

  return {
    states: {},

    summarize: async (chatId) => {
      const files = (useChatStore.getState().draftAttachments[chatId] ?? []).filter(isSummarizable);
      if (files.length === 0 || controllers.has(chatId)) return;
      const controller = new AbortController();
      controllers.set(chatId, controller);
      const total = files.reduce((sum, file) => sum + (file.data?.length ?? 0), 0);
      let done = 0;
      const advance = (chars: number): void => {
        done += chars;
        put(chatId, { kind: 'running', progress: done / total });
      };
      advance(0);
      let failure: LlmFailure | null = null;
      for (const file of files) {
        const isWanted = (): boolean => {
          const { chats, draftAttachments } = useChatStore.getState();
          return chats[chatId] !== undefined && draftAttachments[chatId]?.includes(file) === true;
        };
        const { signal } = controller;
        const result = await summarizeDocument(chatId, file, { signal, isWanted, advance });
        if (!result.ok) {
          failure = result.failure;
          break;
        }
        const summary = { ...file, data: result.text, summarized: true } as const;
        useChatStore.getState().replaceDraftAttachment(chatId, file, summary);
      }
      controllers.delete(chatId);
      put(
        chatId,
        failure === null || failure.kind === 'stopped' ? null : { kind: 'failed', failure },
      );
    },

    stop: (chatId) => controllers.get(chatId)?.abort(),

    clearFailure: (chatId) => {
      if (get().states[chatId]?.kind === 'failed') put(chatId, null);
    },
  };
});
