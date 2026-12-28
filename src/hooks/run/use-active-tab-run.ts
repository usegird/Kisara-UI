import { useShallow } from 'zustand/react/shallow';

import { tabRunOf, type TabRun } from '@/queue/run-scope';
import { useExecutionStore } from '@/store/use-execution-store';
import { useTabsStore } from '@/store/use-tabs-store';

export function useActiveTabRun<T>(select: (run: TabRun) => T): T {
  const activeTab = useTabsStore((state) => state.activeId);
  return useExecutionStore(useShallow((state) => select(tabRunOf(state, activeTab))));
}
