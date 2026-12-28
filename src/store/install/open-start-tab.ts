import { useTabsStore } from '@/store/use-tabs-store';

export function openStartTab(kind: 'chat' | 'workflow'): void {
  const { activeId, keepChatTab, addTab, selectTab } = useTabsStore.getState();
  keepChatTab();
  if (!useTabsStore.getState().tabs.some((tab) => tab.kind === 'workflow')) addTab();
  const { tabs, activeId: current } = useTabsStore.getState();
  const same = tabs.filter((tab) => tab.kind === kind);
  const target = same.find((tab) => tab.id === activeId) ?? same[0];
  if (target !== undefined && target.id !== current) selectTab(target.id);
}
