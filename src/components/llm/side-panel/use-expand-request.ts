import { useEffect, useState } from 'react';

import type { Chat } from '@/chat/types';
import { filledRowsOf } from '@/components/llm/side-panel/prompt-summary';
import { useChatSidePanelStore } from '@/store/use-chat-side-panel-store';

export function useExpandRequest(
  chatId: string,
  chat: Chat | undefined,
  setOpen: (open: ReadonlySet<string>) => void,
): void {
  const request = useChatSidePanelStore((state) =>
    state.expand?.chatId === chatId ? state.expand : null,
  );
  const [expanded, setExpanded] = useState<number | null>(null);
  if (chat !== undefined && request !== null && expanded !== request.seq) {
    setExpanded(request.seq);
    setOpen(new Set(request.rows ?? filledRowsOf(chat)));
  }
  const seq = request?.seq ?? null;
  useEffect(() => {
    if (seq !== null) useChatSidePanelStore.getState().clearExpand();
  }, [seq]);
}
