import { useEffect } from 'react';

import { flashMessage, messageIn } from '@/components/llm/message/log-scroll';
import { useChatSearchStore } from '@/store/use-chat-search-store';

interface SearchTargetLog {
  readonly chatId: string;
  readonly ids: readonly string[];
  readonly start: number;
  readonly end: number;
  readonly root: HTMLElement | null;
  readonly showAround: (index: number) => void;
  readonly onReveal: () => void;
}

export function useSearchTarget(log: SearchTargetLog): void {
  const { chatId, ids, start, end, root, showAround, onReveal } = log;
  const target = useChatSearchStore((state) =>
    state.target?.chatId === chatId ? state.target.messageId : null,
  );
  useEffect(() => {
    if (target === null || root === null || ids.length === 0) return;
    const index = ids.indexOf(target);
    if (index >= 0 && (index < start || index >= end)) {
      showAround(index);
      return;
    }
    useChatSearchStore.getState().setTarget(null);
    const element = messageIn(root, target);
    if (element === null) return;
    onReveal();
    element.scrollIntoView({ block: 'center' });
    element.focus({ preventScroll: true });
    flashMessage(element);
  }, [target, root, ids, start, end, showAround, onReveal]);
}
