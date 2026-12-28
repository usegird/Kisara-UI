import { beforeEach, describe, expect, it } from 'vitest';

import { openStartTab } from '@/store/install/open-start-tab';
import { useSettingsStore } from '@/store/use-settings-store';
import { useTabsStore } from '@/store/use-tabs-store';

function shown(): [string | undefined, number] {
  const { tabs, activeId } = useTabsStore.getState();
  return [tabs.find((tab) => tab.id === activeId)?.kind, tabs.length];
}

beforeEach(() => {
  useSettingsStore.setState({ chatTabsFirst: true });
  useTabsStore.setState({
    tabs: [{ id: 'w0', kind: 'workflow', comfyUrl: '', runSession: 's0' }],
    activeId: 'w0',
    snapshots: {},
  });
});

describe('はじめの画面で選んだ種別', () => {
  it('会話のタブがあればそれを選び、足さない', () => {
    useTabsStore.getState().keepChatTab();
    openStartTab('chat');
    expect(shown()).toEqual(['chat', 2]);
  });

  it('今のタブがその種別なら、同じ種別の前のタブへ移さない', () => {
    const second = useTabsStore.getState().addTab();
    openStartTab('workflow');
    expect(useTabsStore.getState().activeId).toBe(second);
  });

  it.each(['chat', 'workflow'] as const)(
    '会話とワークフローを 1 枚ずつ用意し、%s を選ぶ',
    (kind) => {
      useSettingsStore.setState({ chatTabsFirst: false });
      openStartTab(kind);
      const kinds = useTabsStore.getState().tabs.map((tab) => tab.kind);
      expect([kinds, shown()[0]]).toEqual([['chat', 'workflow'], kind]);
    },
  );

  it('ワークフローのタブが無ければ足し、選んでいた会話のタブは替えない', () => {
    useTabsStore.getState().keepChatTab();
    const chat = useTabsStore.getState().tabs.filter((tab) => tab.kind === 'chat');
    useTabsStore.setState({ tabs: chat, activeId: chat[0]?.id ?? '' });
    openStartTab('chat');
    expect([useTabsStore.getState().activeId, shown()[1]]).toEqual([chat[0]?.id, 2]);
  });
});
