import { useEffect, useRef, useState } from 'react';

import { cancelAfterPaint, scheduleAfterPaint, type AfterPaint } from '@/lib/after-paint';
import { useTabsStore } from '@/store/use-tabs-store';

interface PendingSelect {
  readonly id: string;
  readonly from: string;
}

export interface PaintFirstSelect {
  readonly shownId: string;
  readonly request: (id: string) => void;
}

export function usePaintFirstSelect(): PaintFirstSelect {
  const activeId = useTabsStore((state) => state.activeId);
  const selectTab = useTabsStore((state) => state.selectTab);
  const [pending, setPending] = useState<PendingSelect | null>(null);
  const latest = useRef<PendingSelect | null>(null);
  const scheduled = useRef<AfterPaint | null>(null);

  useEffect(() => () => cancelAfterPaint(scheduled.current), []);

  const commit = (): void => {
    scheduled.current = null;
    const target = latest.current;
    latest.current = null;
    if (target !== null && useTabsStore.getState().activeId === target.from) selectTab(target.id);
    setPending(null);
  };

  const request = (id: string): void => {
    const next = { id, from: useTabsStore.getState().activeId };
    latest.current = next;
    setPending(next);
    if (scheduled.current !== null) return;
    scheduled.current = scheduleAfterPaint(commit);
  };

  const shownId = pending !== null && pending.from === activeId ? pending.id : activeId;
  return { shownId, request };
}
