import { useEffect, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';

import { hasMessagesAfter, isStreaming, selectedCandidate } from '@/chat/edit';
import { isNearBottom } from '@/components/llm/message/log-scroll';
import { useSearchTarget } from '@/components/llm/workspace/use-search-target';
import { useSendState } from '@/components/llm/workspace/use-send-state';
import { useMessageWindow, type MessageWindow } from '@/hooks/chat/use-message-window';
import { useChatStore } from '@/store/use-chat-store';
import { useSettingsStore } from '@/store/use-settings-store';

export interface ChatLog extends Pick<
  MessageWindow,
  'start' | 'attachList' | 'attachTopMark' | 'attachBottomMark'
> {
  readonly ids: readonly string[];
  readonly shown: readonly string[];
  readonly sendable: boolean;
  readonly streaming: boolean;
  readonly confirming: boolean;
  readonly rollback: (messageId: string) => void;
  readonly onRollbackConfirm: () => void;
  readonly onRollbackCancel: () => void;
  readonly onLogScroll: (event: React.UIEvent<HTMLDivElement>) => void;
  readonly attachLog: (element: HTMLDivElement | null) => void;
}

export function useChatLog(chatId: string): ChatLog {
  const ids = useChatStore(
    useShallow((state) => state.chats[chatId]?.messages.map((message) => message.id) ?? []),
  );
  const sendable = useSendState(chatId) === 'ready';
  const tail = useChatStore((state) => {
    const last = state.chats[chatId]?.messages.at(-1);
    const candidate = last === undefined ? undefined : selectedCandidate(last);
    return (candidate?.content.length ?? 0) + (candidate?.reasoning.length ?? 0);
  });
  const streaming = useChatStore((state) => {
    const chat = state.chats[chatId];
    return chat !== undefined && isStreaming(chat);
  });
  const [confirmFrom, setConfirmFrom] = useState<string | null>(null);
  const log = useRef<HTMLDivElement>(null);
  const [logRoot, setLogRoot] = useState<HTMLDivElement | null>(null);
  const attachLog = (element: HTMLDivElement | null): void => {
    log.current = element;
    setLogRoot(element);
  };
  const atBottom = useRef(true);
  const logWindow = useSettingsStore((state) => state.chatLogWindow);
  const { start, end, attachTopMark, attachBottomMark, attachList, showAround } = useMessageWindow(
    ids.length,
    { size: logWindow },
    chatId,
    logRoot,
  );
  const shown = start === 0 && end === ids.length ? ids : ids.slice(start, end);

  useEffect(() => {
    const element = log.current;
    if (element !== null && atBottom.current) element.scrollTop = element.scrollHeight;
  }, [tail, ids.length]);

  useEffect(() => {
    if (logRoot === null) return;
    const observer = new ResizeObserver(() => {
      if (atBottom.current) logRoot.scrollTop = logRoot.scrollHeight;
    });
    observer.observe(logRoot);
    return () => observer.disconnect();
  }, [logRoot]);

  const onReveal = (): void => {
    atBottom.current = false;
  };
  useSearchTarget({ chatId, ids, start, end, root: logRoot, showAround, onReveal });

  const rollback = (messageId: string): void => {
    const chat = useChatStore.getState().chats[chatId];
    if (chat !== undefined && hasMessagesAfter(chat, messageId)) setConfirmFrom(messageId);
    else useChatStore.getState().rollback(chatId, messageId);
  };

  const onLogScroll = (event: React.UIEvent<HTMLDivElement>): void => {
    atBottom.current = isNearBottom(event.currentTarget);
  };
  const onRollbackConfirm = (): void => {
    if (confirmFrom !== null) useChatStore.getState().rollback(chatId, confirmFrom);
    setConfirmFrom(null);
  };
  const onRollbackCancel = (): void => setConfirmFrom(null);

  return {
    ids,
    shown,
    start,
    sendable,
    streaming,
    confirming: confirmFrom !== null,
    rollback,
    onRollbackConfirm,
    onRollbackCancel,
    onLogScroll,
    attachLog,
    attachList,
    attachTopMark,
    attachBottomMark,
  };
}
