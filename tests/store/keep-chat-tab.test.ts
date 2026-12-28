import { beforeEach, describe, expect, it } from 'vitest';

import { useSettingsStore } from '@/store/use-settings-store';
import { startKeepingChatTab, useTabsStore } from '@/store/use-tabs-store';

function kinds(): string[] {
  return useTabsStore.getState().tabs.map((tab) => tab.kind);
}

beforeEach(() => {
  useSettingsStore.setState({ chatTabsFirst: true });
  useTabsStore.setState({
    tabs: [{ id: 'w0', kind: 'workflow', comfyUrl: '', runSession: 's0' }],
    activeId: 'w0',
  });
});

describe('会話のタブを残す', () => {
  it('読み戻しの前は足さず、始めると左端に足す。選んでいるタブは変えない', () => {
    useTabsStore.getState().addTab();
    expect(kinds()).toEqual(['workflow', 'workflow']);
    const active = useTabsStore.getState().activeId;

    startKeepingChatTab();
    expect(kinds()).toEqual(['chat', 'workflow', 'workflow']);
    expect(useTabsStore.getState().activeId).toBe(active);
  });

  it('最後の会話のタブを閉じても足さない', () => {
    startKeepingChatTab();
    const chat = useTabsStore.getState().tabs[0]?.id ?? '';
    useTabsStore.getState().closeTab(chat);

    expect(kinds()).toEqual(['workflow']);
  });

  it('寄せない設定では足さない。入れ直すとその場で足す', () => {
    useSettingsStore.setState({ chatTabsFirst: false });
    useTabsStore.setState({ tabs: [{ id: 'w0', kind: 'workflow', comfyUrl: '', runSession: 's0' }] });
    startKeepingChatTab();
    expect(kinds()).toEqual(['workflow']);

    useSettingsStore.getState().setChatTabsFirst(true);
    expect(kinds()).toEqual(['chat', 'workflow']);
  });
});
