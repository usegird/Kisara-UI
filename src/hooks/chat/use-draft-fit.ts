import { useDeferredValue, useMemo } from 'react';

import type { DraftFit } from '@/chat/attachment-fit';
import { isStreaming } from '@/chat/edit';
import type { Attachment } from '@/chat/types';
import { useInputLimit } from '@/hooks/chat/use-input-limit';
import { currentDraftFit, isTextOverLimit } from '@/store/chat/draft-fit';
import { useChatStore } from '@/store/use-chat-store';
import { useSettingsStore } from '@/store/use-settings-store';

const NO_ATTACHMENTS: readonly Attachment[] = [];

export function useDraftFit(chatId: string): DraftFit | null {
  'use no memo';
  const attachments = useChatStore((state) => state.draftAttachments[chatId] ?? NO_ATTACHMENTS);
  const attached = attachments.length > 0;
  const text = useDeferredValue(
    useChatStore((state) => (attached ? (state.drafts[chatId] ?? '') : '')),
  );
  const chat = useChatStore((state) => {
    const current = attached ? state.chats[chatId] : undefined;
    return current === undefined || isStreaming(current) ? undefined : current;
  });
  const { limit } = useInputLimit();
  const systemPrompt = useSettingsStore((state) => state.llmSystemPrompt);
  const webSearchOn = useSettingsStore((state) => state.webSearchOn);
  return useMemo(
    () => (chat === undefined ? null : currentDraftFit(chatId, chat, { text, attachments })),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 後ろの 3 つは、計算の中でストアから読む設定
    [chatId, chat, text, attachments, limit, systemPrompt, webSearchOn],
  );
}

export function useTextOverLimit(chatId: string): boolean {
  'use no memo';
  const text = useDeferredValue(
    useChatStore((state) =>
      (state.draftAttachments[chatId] ?? NO_ATTACHMENTS).length > 0
        ? ''
        : (state.drafts[chatId] ?? ''),
    ),
  );
  const typed = text.trim().length > 0;
  const chat = useChatStore((state) => {
    const current = typed ? state.chats[chatId] : undefined;
    return current === undefined || isStreaming(current) ? undefined : current;
  });
  const { limit } = useInputLimit();
  const systemPrompt = useSettingsStore((state) => state.llmSystemPrompt);
  const webSearchOn = useSettingsStore((state) => state.webSearchOn);
  return useMemo(
    () => chat !== undefined && isTextOverLimit(chatId, chat, text),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 後ろの 3 つは、計算の中でストアから読む設定
    [chatId, chat, text, limit, systemPrompt, webSearchOn],
  );
}
