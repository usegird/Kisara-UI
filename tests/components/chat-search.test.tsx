// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { ChatListColumn } from '@/components/llm/chat-list/ChatListColumn';
import { t } from '@/i18n';
import { clearChatSearch, startChatSearch } from '@/store/chat/chat-search';
import { settleChatWrites, startChatPersist } from '@/store/persist/chat-persist';
import {
  createMemoryChatTables,
  installBrowserChatTables,
  saveChatTo,
} from '@/store/persist/chat-repo';
import { useChatSearchStore } from '@/store/use-chat-search-store';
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
  const save = (id: string, name: string, texts: string[], updatedAt: number): Promise<unknown> =>
    saveChatTo(
      id,
      chat(
        texts.map((text, at) => chatMessage(`${id}-${String(at)}`, 'user', [text])),
        { name, updatedAt },
      ),
      BROWSER,
    );
  await save('c1', 'old', ['a red dragon', 'nothing', 'dragon again'], 1);
  await save('c2', 'new', ['one dragon'], 2);
  await save('c3', 'other', ['cat'], 3);
});

afterEach(async () => {
  cleanup();
  clearChatSearch();
  useChatSearchStore.getState().setTarget(null);
  stop();
  await settleChatWrites();
  installBrowserChatTables(null);
});

async function type(text: string): Promise<HTMLElement> {
  render(<ChatListColumn activeChatId="none" />);
  await screen.findByTitle('other');
  const field = screen.getByRole('searchbox', { name: t('llm.sidebar.search.label') });
  fireEvent.change(field, { target: { value: text } });
  return field;
}

const startButton = (): HTMLElement =>
  screen.getByRole('button', { name: t('llm.sidebar.search.start') });

describe('会話の検索', () => {
  it('打つだけでは探さず、虫眼鏡を押すと当たった会話を新しい順に出す', async () => {
    await type('dragon');
    expect(screen.queryByTitle('other')).not.toBeNull();
    fireEvent.click(startButton());
    await waitFor(() => expect(useChatSearchStore.getState().running).toBe(false));
    expect(screen.queryByTitle('other')).toBeNull();
    const names = ['new', 'old'].map((name) => screen.getByTitle(name));
    expect(names[0]?.compareDocumentPosition(names[1] as Node)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
  });

  it('× でも Esc でも会話の一覧に戻る', async () => {
    const field = await type('dragon');
    fireEvent.click(startButton());
    fireEvent.click(await screen.findByRole('button', { name: t('llm.sidebar.search.clear') }));
    expect(await screen.findByTitle('other')).toBeTruthy();
    expect(document.activeElement).toBe(field);

    fireEvent.change(field, { target: { value: 'dragon' } });
    fireEvent.submit(field);
    await waitFor(() => expect(screen.queryByTitle('other')).toBeNull());
    fireEvent.keyDown(field, { key: 'Escape' });
    expect(await screen.findByTitle('other')).toBeTruthy();
  });

  it('件数を押して並べた発言を押すと、会話を開いてその発言を送る先にする', async () => {
    await type('dragon');
    fireEvent.click(startButton());
    fireEvent.click(
      await screen.findByRole('button', {
        name: t('llm.sidebar.search.expand', { name: 'old', count: 2 }),
      }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'dragon again' }));
    expect(useChatSearchStore.getState().target).toEqual({ chatId: 'c1', messageId: 'c1-2' });
    await waitFor(() => {
      expect(useTabsStore.getState().tabs.some((tab) => tab.chatId === 'c1')).toBe(true);
    });
  });

  it('当たらなければその旨を出す', async () => {
    await type('zebra');
    fireEvent.click(startButton());
    expect(await screen.findByText(t('llm.sidebar.search.none'))).toBeTruthy();
  });
});

describe('startChatSearch', () => {
  const listed = [{ id: 'c1', title: 'old' }];

  it('名前だけに当たった会話も出す', async () => {
    useChatSearchStore.getState().setDraft('old');
    await startChatSearch(listed);
    expect(useChatSearchStore.getState().results).toEqual({ c1: { count: 0, hits: [] } });
  });

  it('途中でやめた検索は、後から結果を足さない', async () => {
    useChatSearchStore.getState().setDraft('dragon');
    const running = startChatSearch(listed);
    clearChatSearch();
    await running;
    expect(useChatSearchStore.getState()).toMatchObject({ query: '', running: false, results: {} });
  });
});
