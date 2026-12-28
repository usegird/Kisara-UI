// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { ChatListColumn } from '@/components/llm/chat-list/ChatListColumn';
import { flushChat, settleChatWrites, startChatPersist } from '@/store/persist/chat-persist';
import {
  createMemoryChatTables,
  installBrowserChatTables,
  saveChatTo,
} from '@/store/persist/chat-repo';
import { useChatLibraryStore } from '@/store/use-chat-library-store';
import { useChatStore } from '@/store/use-chat-store';
import { useSettingsStore } from '@/store/use-settings-store';
import { useTabsStore } from '@/store/use-tabs-store';

import { chat, chatMessage } from '../helpers/llm';

const BROWSER = { kind: 'browser' } as const;
let stop: () => void;

beforeEach(async () => {
  installBrowserChatTables(createMemoryChatTables());
  useTabsStore.setState({
    tabs: [{ id: 'tab-1', kind: 'workflow', comfyUrl: '' }],
    activeId: 'tab-1',
  });
  stop = startChatPersist();
  await saveChatTo('c1', chat([chatMessage('u', 'user', ['hello'])], { name: 'kept' }), BROWSER);
});

afterEach(async () => {
  cleanup();
  stop();
  await settleChatWrites();
  installBrowserChatTables(null);
});

async function openRowMenu(): Promise<void> {
  fireEvent.contextMenu(await screen.findByTitle('kept'));
}

describe('行のメニュー', () => {
  it('エクスポートの上に会話を複製を出し、クリアは出さない（入力欄の /clear へ）', async () => {
    render(<ChatListColumn activeChatId="none" />);
    await openRowMenu();
    const items = (await screen.findAllByRole('menuitem')).map((item) => item.textContent);
    expect(items).toEqual(['別のタブで開く', '名前を変更', '会話を複製', 'エクスポート', '削除']);
  });

  it('別のタブで開くは、今の会話のタブを替えずに新しいタブで開く（アイコンもメニューも）', async () => {
    useTabsStore.setState({
      tabs: [{ id: 'tab-1', kind: 'chat', comfyUrl: '', chatId: 'now' }],
      activeId: 'tab-1',
    });
    render(<ChatListColumn activeChatId="now" />);
    fireEvent.click(await screen.findByRole('button', { name: 'kept を別のタブで開く' }));
    await waitFor(() => {
      const { tabs, activeId } = useTabsStore.getState();
      expect(tabs.map((tab) => tab.chatId)).toEqual(['c1', 'now']);
      expect(tabs.find((tab) => tab.id === activeId)?.chatId).toBe('c1');
    });
  });
});

describe('フォークした会話', () => {
  it('元の下に字下げして出し、切り離すと字下げが無くなる', async () => {
    const forked = chat([chatMessage('u', 'user', ['hello'])], {
      name: 'forked',
      forkedFrom: 'c1',
    });
    await saveChatTo('c2', forked, BROWSER);
    render(<ChatListColumn activeChatId="none" />);
    const levelOf = (name: string): string | null | undefined =>
      screen.getByTitle(name).closest('li')?.getAttribute('aria-level');
    await screen.findByTitle('forked');
    expect([levelOf('kept'), levelOf('forked')]).toEqual(['1', '2']);

    fireEvent.contextMenu(screen.getByTitle('forked'));
    fireEvent.click(await screen.findByRole('menuitem', { name: '元の会話から切り離す' }));
    await waitFor(() => expect(levelOf('forked')).toBe('1'));
  });
});

describe('引き出しで出しているとき', () => {
  beforeEach(() => {
    useSettingsStore.setState({ chatSidebarCollapsed: true });
    useChatLibraryStore.setState({ drawerOpen: true });
    useTabsStore.setState({
      tabs: [{ id: 'tab-1', kind: 'chat', comfyUrl: '', chatId: 'now' }],
      activeId: 'tab-1',
    });
  });

  afterEach(() => {
    useSettingsStore.setState({ chatSidebarCollapsed: false });
    useChatLibraryStore.setState({ drawerOpen: false });
  });

  it('行のメニュー（一覧の外に描く）を押しても Esc でも引っ込めず、別のタブで開くが効く', async () => {
    render(<ChatListColumn activeChatId="now" />);
    fireEvent.click(await screen.findByRole('button', { name: 'kept のメニュー' }));
    const item = await screen.findByRole('menuitem', { name: '別のタブで開く' });
    fireEvent.keyDown(item, { key: 'Escape' });
    expect(useChatLibraryStore.getState().drawerOpen).toBe(true);

    fireEvent.click(await screen.findByRole('button', { name: 'kept のメニュー' }));
    const again = await screen.findByRole('menuitem', { name: '別のタブで開く' });
    fireEvent.pointerDown(again);
    fireEvent.click(again);
    await waitFor(() => {
      expect(useTabsStore.getState().tabs.map((tab) => tab.chatId)).toEqual(['c1', 'now']);
    });
  });

  it('一覧の外を押す・外で Esc を押すと引っ込める', async () => {
    render(<ChatListColumn activeChatId="now" />);
    await screen.findByTitle('kept');
    fireEvent.pointerDown(document.body);
    expect(useChatLibraryStore.getState().drawerOpen).toBe(false);

    useChatLibraryStore.setState({ drawerOpen: true });
    await screen.findByTitle('kept');
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(useChatLibraryStore.getState().drawerOpen).toBe(false);
  });
});

describe('今の会話の行', () => {
  it('今の会話の行では、別のタブで開くのアイコンとメニューを押せない', async () => {
    render(<ChatListColumn activeChatId="c1" />);
    const icon = await screen.findByRole('button', { name: 'kept を別のタブで開く' });
    expect(icon.hasAttribute('disabled')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'kept のメニュー' }));
    const item = await screen.findByRole('menuitem', { name: '別のタブで開く' });
    expect(item.getAttribute('aria-disabled')).toBe('true');
  });
});

describe('一覧を取った後に作った会話を手放す', () => {
  const FRESH = 'fresh talk';

  async function talk(onEmpty?: () => void): Promise<string> {
    const chatId = useChatStore.getState().add();
    onEmpty?.();
    useTabsStore.setState({
      tabs: [{ id: 'tab-1', kind: 'chat', comfyUrl: '', chatId }],
      activeId: 'tab-1',
    });
    render(<ChatListColumn activeChatId={chatId} />);
    await screen.findByTitle('kept');
    act(() => {
      const talked = chat([chatMessage('m', 'user', ['hi'])], { name: FRESH });
      useChatStore.getState().put(chatId, talked, BROWSER);
    });
    await screen.findByTitle(FRESH);
    return chatId;
  }

  async function expectListed(chatId: string): Promise<void> {
    expect(useChatStore.getState().chats[chatId]).toBeUndefined();
    await act(() => settleChatWrites());
    expect(await screen.findByTitle(FRESH)).toBeTruthy();
  }

  it('新しい会話を押しても、まだ書いていなかった前の会話が残る', async () => {
    const chatId = await talk();
    fireEvent.click(screen.getByRole('button', { name: '新しいチャット' }));
    await expectListed(chatId);
  });

  it('書き終えていた会話は、新しい会話を押した瞬間も消えない', async () => {
    const chatId = await talk();
    await act(() => flushChat(chatId));
    fireEvent.click(screen.getByRole('button', { name: '新しいチャット' }));
    expect(screen.queryByTitle(FRESH)).not.toBeNull();
    await expectListed(chatId);
  });

  it('ページを開いたときからある空の会話で話しても、押した瞬間に消えない', async () => {
    const chatId = await talk(() => {
      stop();
      stop = startChatPersist();
    });
    await act(() => flushChat(chatId));
    fireEvent.click(screen.getByRole('button', { name: '新しいチャット' }));
    expect(screen.queryByTitle(FRESH)).not.toBeNull();
    await expectListed(chatId);
  });

  it('書いた後に変えた名前は、手放した後の一覧にも出る', async () => {
    const chatId = await talk();
    await act(() => flushChat(chatId));
    act(() => useChatStore.getState().update(chatId, { name: 'renamed' }));
    fireEvent.click(screen.getByRole('button', { name: '新しいチャット' }));
    await act(() => settleChatWrites());
    expect(await screen.findByTitle('renamed')).toBeTruthy();
  });

  it('別の会話を開いても、前の会話が残る', async () => {
    const chatId = await talk();
    fireEvent.click(screen.getByTitle('kept'));
    await waitFor(() => expect(useChatStore.getState().chats.c1).toBeDefined());
    await expectListed(chatId);
  });

  it('タブを閉じても、閉じた会話が残る', async () => {
    const chatId = await talk();
    act(() => useTabsStore.getState().closeTab('tab-1'));
    await expectListed(chatId);
  });
});
