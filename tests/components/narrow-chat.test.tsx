// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SidePanel } from '@/components/comfy/SidePanel';
import { ChatListColumn } from '@/components/llm/chat-list/ChatListColumn';
import { ChatComposer } from '@/components/llm/workspace/ChatComposer';
import {
  CHAT_LIST_DRAWER_QUERY,
  COARSE_POINTER_QUERY,
  NARROW_SCREEN_QUERY,
} from '@/lib/media-query';
import { useChatLibraryStore } from '@/store/use-chat-library-store';
import { useChatStore } from '@/store/use-chat-store';
import { useSettingsStore } from '@/store/use-settings-store';
import { useTabsStore } from '@/store/use-tabs-store';

import { stubMediaQuery, stubMissingDom } from '../helpers/dom';

vi.mock('@/hooks/run/use-queue-watch', () => ({ useQueueWatch: () => undefined }));

beforeEach(() => {
  stubMissingDom();
  useSettingsStore.setState({
    sidePanelCollapsed: false,
    chatSidebarCollapsed: false,
    sidePanelDock: 'right',
  });
  useChatLibraryStore.setState({ drawerOpen: false });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  useSettingsStore.setState({ chatSidebarCollapsed: false, sidePanelDock: 'right' });
  useChatLibraryStore.setState({ drawerOpen: false });
});

describe('狭い画面の右の列', () => {
  it('ピン止めしていても縮めて出し、引き出しにピン止めを出さず、設定は変えない', () => {
    stubMediaQuery(NARROW_SCREEN_QUERY, true);
    render(<SidePanel />);
    expect(screen.queryByRole('tablist')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /設定/ }));
    expect(screen.getByRole('tablist')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /ピン止め/ })).toBeNull();
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(useSettingsStore.getState().sidePanelCollapsed).toBe(false);
  });

  it('下に置いていれば縮めない', () => {
    stubMediaQuery(NARROW_SCREEN_QUERY, true);
    useSettingsStore.setState({ sidePanelDock: 'bottom' });
    render(<SidePanel />);
    expect(screen.getByRole('tablist')).toBeTruthy();
  });
});

describe('狭い画面の会話の一覧', () => {
  it('列を出さず、ハンバーガーメニューは設定を変えずに引き出しを出し入れする', () => {
    stubMediaQuery(CHAT_LIST_DRAWER_QUERY, true);
    render(<ChatListColumn activeChatId="now" />);
    expect(screen.queryByRole('navigation')).toBeNull();

    const { toggleList } = useChatLibraryStore.getState();
    toggleList();
    expect(useChatLibraryStore.getState().drawerOpen).toBe(true);
    toggleList();
    expect(useChatLibraryStore.getState().drawerOpen).toBe(false);
    useChatLibraryStore.getState().openList();
    expect(useChatLibraryStore.getState().drawerOpen).toBe(true);
    expect(useSettingsStore.getState().chatSidebarCollapsed).toBe(false);
  });

  it('引き出しにピン止めを出さない', () => {
    stubMediaQuery(CHAT_LIST_DRAWER_QUERY, true);
    useChatLibraryStore.setState({ drawerOpen: true });
    render(<ChatListColumn activeChatId="now" />);
    expect(screen.getByRole('navigation')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /ピン止め/ })).toBeNull();
  });

  it('縮めていても、新しい会話で引き出しを出さない', () => {
    stubMediaQuery(CHAT_LIST_DRAWER_QUERY, true);
    useSettingsStore.setState({ chatSidebarCollapsed: true });
    useTabsStore.getState().addChatTab();
    expect(useChatLibraryStore.getState().drawerOpen).toBe(false);
  });
});

describe('入力欄の Enter', () => {
  const press = (init: KeyboardEventInit): boolean => {
    const chatId = useChatStore.getState().add();
    useChatStore.getState().setDraft(chatId, 'a');
    render(<ChatComposer chatId={chatId} />);
    return fireEvent.keyDown(screen.getByRole('textbox', { name: 'メッセージ' }), {
      key: 'Enter',
      ...init,
    });
  };

  it('指で触れる端末では改行し、Ctrl・Cmd と押したときだけ送る', () => {
    stubMediaQuery(COARSE_POINTER_QUERY, true);
    expect(press({})).toBe(true);
    expect(screen.getByRole('textbox', { name: 'メッセージ' }).getAttribute('placeholder')).toBe(
      'メッセージ',
    );
    cleanup();
    expect(press({ ctrlKey: true })).toBe(false);
    cleanup();
    expect(press({ metaKey: true })).toBe(false);
  });

  it('マウスの端末では Enter で送り、Shift+Enter で改行する', () => {
    stubMediaQuery(COARSE_POINTER_QUERY, false);
    expect(press({})).toBe(false);
    cleanup();
    expect(press({ shiftKey: true })).toBe(true);
  });
});
