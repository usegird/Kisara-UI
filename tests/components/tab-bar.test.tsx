// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { TabAdder } from '@/components/app/TabAddControls';
import { TabBar } from '@/components/app/TabBar';
import { ContextMenuItem } from '@/components/ui/context-menu';
import { useSettingsStore } from '@/store/use-settings-store';
import { useTabsStore, type TabLabel } from '@/store/use-tabs-store';

const LABEL: TabLabel = { name: 'A', dirty: false };
const TAB_WIDTH = 80;
const VIEW_WIDTH = 100;

beforeEach(() => {
  useTabsStore.getState().addTab();
});

afterEach(() => {
  cleanup();
});

const CHAT = { key: 'chat', label: 'チャット', onAdd: vi.fn() };
const WORKFLOW = { key: 'workflow', label: '画像生成', onAdd: vi.fn() };

function renderBar(adder: TabAdder = { mode: 'menu', choices: [CHAT, WORKFLOW] }): void {
  render(<TabBar useTabLabel={() => LABEL} onRename={vi.fn()} adder={adder} />);
}

function ownedBy(list: HTMLElement): Element[] {
  return [...list.querySelectorAll('button, [role]')].filter(
    (element) => element.closest('[aria-hidden="true"]') === null,
  );
}

describe('タブバーの読み上げ', () => {
  it('tablist の子はタブだけ（閉じる・種類を選ぶボタンは外に置く）。寄せていなければ種類ごとの ＋ は置かない', () => {
    renderBar();
    const owned = ownedBy(screen.getByRole('tablist'));
    expect(owned.length).toBeGreaterThan(0);
    expect(owned.every((element) => element.getAttribute('role') === 'tab')).toBe(true);
    const kinds = screen.getByRole('button', { name: 'タブの種類を選ぶ' });
    expect(kinds.querySelector('.lucide-plus')).not.toBeNull();
    expect(screen.queryByRole('button', { name: /のタブを追加/ })).toBeNull();
  });

  it('仕切り線は、会話のタブと残りのタブの両方があるときだけ tablist の外に引く', () => {
    const split: TabAdder = {
      mode: 'split',
      lead: CHAT,
      tail: WORKFLOW,
      isLead: (tab) => tab.kind === 'chat',
    };
    useTabsStore.setState({
      tabs: useTabsStore.getState().tabs.filter((tab) => tab.kind !== 'chat'),
    });
    renderBar(split);
    expect(document.querySelector('[data-tab-divider]')).toBeNull();

    act(() => void useTabsStore.getState().addChatTab());
    const divider = document.querySelector('[data-tab-divider]');
    expect(divider).not.toBeNull();
    expect(screen.getByRole('tablist').contains(divider)).toBe(false);
  });

  it('先頭のまとまりを分けると ▾ を置かず、帯の左端と右に ＋ を置く（tablist の外）', () => {
    useTabsStore.getState().addChatTab();
    renderBar({ mode: 'split', lead: CHAT, tail: WORKFLOW, isLead: (tab) => tab.kind === 'chat' });

    expect(screen.queryByRole('button', { name: 'タブの種類を選ぶ' })).toBeNull();
    const list = screen.getByRole('tablist');
    expect(ownedBy(list).every((element) => element.getAttribute('role') === 'tab')).toBe(true);
    const lead = screen.getByRole('button', { name: 'チャットのタブを追加' });
    const tail = screen.getByRole('button', { name: '画像生成のタブを追加' });
    const { DOCUMENT_POSITION_FOLLOWING: after } = Node;
    expect(lead.compareDocumentPosition(list) & after).toBe(after);
    expect(list.compareDocumentPosition(tail) & after).toBe(after);

    fireEvent.click(lead);
    fireEvent.click(tail);
    expect(CHAT.onAdd).toHaveBeenCalledTimes(1);
    expect(WORKFLOW.onAdd).toHaveBeenCalledTimes(1);
  });

  it('先頭のまとまりのタブが無い間だけ、まとまりの ＋ に文字も出す', () => {
    const { tabs } = useTabsStore.getState();
    useTabsStore.setState({ tabs: tabs.filter((tab) => tab.kind !== 'chat') });
    const lead = { ...CHAT, text: '会話' };
    const adder: TabAdder = {
      mode: 'split',
      lead,
      tail: WORKFLOW,
      isLead: (tab) => tab.kind === 'chat',
    };
    renderBar(adder);
    expect(screen.getByRole('button', { name: '会話のタブを追加' }).textContent).toBe('会話');
    cleanup();
    useTabsStore.getState().addChatTab();
    renderBar(adder);
    expect(screen.getByRole('button', { name: 'チャットのタブを追加' }).textContent).toBe('');
  });

  it('残りのタブが無い間だけ、帯の右の ＋ に文字も出す', () => {
    const tail = { ...WORKFLOW, text: '画像' };
    const adder: TabAdder = {
      mode: 'split',
      lead: CHAT,
      tail,
      isLead: (tab) => tab.kind === 'chat',
    };
    useTabsStore.getState().addChatTab();
    const { tabs } = useTabsStore.getState();
    useTabsStore.setState({ tabs: tabs.filter((tab) => tab.kind === 'chat') });
    renderBar(adder);
    expect(screen.getByRole('button', { name: '画像のタブを追加' }).textContent).toBe('画像');
    cleanup();
    useTabsStore.getState().addTab();
    renderBar(adder);
    expect(screen.getByRole('button', { name: '画像生成のタブを追加' }).textContent).toBe('');
  });

  it('閉じる × を置かず、タブを中身の欄（tabpanel）と結ぶ', () => {
    renderBar();
    expect(screen.queryByRole('button', { name: /閉じる/ })).toBeNull();
    expect(document.querySelectorAll('[title*="を閉じる"]')).toHaveLength(0);
    const tab = screen.getAllByRole('tab').at(-1);
    expect(tab?.getAttribute('aria-controls')).toBe('app-tab-panel');
    expect(tab?.id).toMatch(/^app-tab-/);
  });

  it('タブの上の Delete で閉じる', () => {
    renderBar();
    const before = useTabsStore.getState().tabs.length;
    const tab = screen.getAllByRole('tab').at(-1);
    if (tab === undefined) throw new Error('no tab');
    expect(tab.getAttribute('aria-keyshortcuts')).toBe('Delete');
    fireEvent.keyDown(tab, { key: 'Delete' });
    expect(useTabsStore.getState().tabs.length).toBe(before - 1);
  });
});

describe('タブの右クリックメニュー', () => {
  it('種別の層の項目は、保存などを先頭に、並びの項目を「右へ移す」の下に置く', async () => {
    render(
      <TabBar
        useTabLabel={() => LABEL}
        onRename={vi.fn()}
        menu={<ContextMenuItem onClick={vi.fn()}>上書き保存</ContextMenuItem>}
        moveMenu={<ContextMenuItem onClick={vi.fn()}>タブを複製</ContextMenuItem>}
      />,
    );
    const { activeId } = useTabsStore.getState();
    const tab = screen.getAllByRole('tab').find((item) => item.id.endsWith(activeId));
    if (tab === undefined) throw new Error('no tab');
    fireEvent.contextMenu(tab);
    const items = (await screen.findAllByRole('menuitem')).map((item) => item.textContent);
    expect(items).toEqual(['上書き保存', '左へ移す', '右へ移す', 'タブを複製', '閉じる']);
  });

  it('種別の層の項目を「閉じる」の下に置き、アクティブでないタブにも出す', async () => {
    useTabsStore.getState().addTab();
    const { tabs, activeId } = useTabsStore.getState();
    render(
      <TabBar
        useTabLabel={() => LABEL}
        onRename={vi.fn()}
        closeMenu={(tab) => <ContextMenuItem onClick={vi.fn()}>削除 {tab.id}</ContextMenuItem>}
      />,
    );
    const other = tabs.find((tab) => tab.id !== activeId);
    if (other === undefined) throw new Error('no other tab');
    const tab = screen.getAllByRole('tab').find((item) => item.id.endsWith(other.id));
    if (tab === undefined) throw new Error('no tab');
    fireEvent.contextMenu(tab);
    const items = (await screen.findAllByRole('menuitem')).map((item) => item.textContent);
    expect(items.slice(-2)).toEqual(['閉じる', `削除 ${other.id}`]);
  });
});

describe('タブを押したときの切り替え', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  function setupTabs(): { readonly first: string; readonly others: HTMLElement[] } {
    useTabsStore.getState().addTab();
    useTabsStore.getState().addTab();
    const first = useTabsStore.getState().activeId;
    vi.useFakeTimers();
    renderBar();
    const others = screen.getAllByRole('tab').filter((tab) => !tab.id.endsWith(first));
    return { first, others };
  }

  const selected = (tab: HTMLElement | undefined): string | null | undefined =>
    tab?.getAttribute('aria-selected');

  it('押したタブを先に選択状態で見せ、描いたあとに中身を切り替える', () => {
    const { first, others } = setupTabs();
    const target = others[0];
    if (target === undefined) throw new Error('no tab');
    fireEvent.click(target);
    expect(selected(target)).toBe('true');
    expect(useTabsStore.getState().activeId).toBe(first);

    act(() => {
      vi.runAllTimers();
    });
    expect(target.id.endsWith(useTabsStore.getState().activeId)).toBe(true);
    expect(selected(target)).toBe('true');
  });

  it('切り替わる前に続けて押したら、最後に押したタブへ切り替える', () => {
    const { others } = setupTabs();
    const [second, third] = others;
    if (second === undefined || third === undefined) throw new Error('no tab');
    const switched: string[] = [];
    const stop = useTabsStore.subscribe((state, previous) => {
      if (state.activeId !== previous.activeId) switched.push(state.activeId);
    });
    fireEvent.click(second);
    fireEvent.click(third);
    act(() => {
      vi.runAllTimers();
    });
    expect(third.id.endsWith(useTabsStore.getState().activeId)).toBe(true);
    expect(selected(second)).toBe('false');
    stop();
    expect(switched).toHaveLength(1);
  });

  it('待つ間にほかの手続きがタブを切り替えたら、そちらを残す', () => {
    const { others } = setupTabs();
    const [second, third] = others;
    if (second === undefined || third === undefined) throw new Error('no tab');
    fireEvent.click(second);
    const elsewhere = third.id.replace(/^app-tab-/, '');
    act(() => useTabsStore.getState().selectTab(elsewhere));
    act(() => {
      vi.runAllTimers();
    });
    expect(useTabsStore.getState().activeId).toBe(elsewhere);
    expect(selected(third)).toBe('true');
  });
});

describe('収まらないタブの並べ方', () => {
  afterEach(() => {
    useSettingsStore.setState({ tabsWrap: false });
    vi.restoreAllMocks();
  });

  const strip = (): HTMLElement => screen.getByRole('tablist').parentElement as HTMLElement;

  it('既定は 1 行で横に送り、設定を入れると折り返す', () => {
    expect(useSettingsStore.getState().tabsWrap).toBe(false);
    renderBar();
    expect(strip().className).toContain('overflow-x-auto');
    expect(strip().className).not.toContain('flex-wrap');

    act(() => useSettingsStore.getState().setTabsWrap(true));
    expect(strip().className).toContain('flex-wrap');
    expect(strip().className).not.toContain('overflow-x-auto');
  });

  it('複数行で会話のタブを寄せているとき、残りのタブの ＋ は最後のタブの右（並びの中）に置く', () => {
    useTabsStore.getState().addChatTab();
    const split: TabAdder = {
      mode: 'split',
      lead: CHAT,
      tail: WORKFLOW,
      isLead: (tab) => tab.kind === 'chat',
    };
    renderBar(split);
    const tail = (): HTMLElement => screen.getByRole('button', { name: '画像生成のタブを追加' });
    expect(strip().contains(tail())).toBe(false);

    act(() => useSettingsStore.getState().setTabsWrap(true));
    expect(strip().contains(tail())).toBe(true);
    expect(screen.queryByRole('tablist')?.contains(tail())).toBe(false);
  });

  it('1 行のとき、新しく開いたタブが帯の外なら見えるところまで送る', () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ) {
      const view = strip();
      if (this === view) return new DOMRect(0, 0, VIEW_WIDTH, 32);
      const index = [...(this.parentElement?.children ?? [])].indexOf(this);
      return new DOMRect(index * TAB_WIDTH - view.scrollLeft, 0, TAB_WIDTH, 32);
    });
    renderBar();
    const before = strip().scrollLeft;

    act(() => {
      useTabsStore.getState().addTab();
      useTabsStore.getState().addTab();
    });
    const count = useTabsStore.getState().tabs.length;
    const lastRight = count * TAB_WIDTH;
    expect(strip().scrollLeft).toBeGreaterThan(before);
    expect(strip().scrollLeft).toBeGreaterThanOrEqual(lastRight - VIEW_WIDTH);
  });
});
