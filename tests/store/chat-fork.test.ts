import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { serializeConversations } from '@/chat/conversation-file';
import { parseConversations } from '@/chat/conversation-file-parse';
import { detachFork } from '@/store/chat/chat-fork';
import {
  deleteChat,
  duplicateChat,
  forkChat,
  openChat,
  renameChat,
} from '@/store/chat/chat-library';
import { importChatFile } from '@/store/chat/chat-transfer';
import { settleChatWrites, startChatPersist } from '@/store/persist/chat-persist';
import {
  createMemoryChatTables,
  installBrowserChatTables,
  listChatsIn,
  loadChatFrom,
  saveChatTo,
} from '@/store/persist/chat-repo';
import { useChatStore } from '@/store/use-chat-store';
import { useTabsStore } from '@/store/use-tabs-store';

import { chat, chatMessage } from '../helpers/llm';

const BROWSER = { kind: 'browser' } as const;
const TURNS = [chatMessage('u1', 'user', ['first']), chatMessage('a1', 'assistant', ['answer'])];
let stop: () => void;

beforeEach(() => {
  installBrowserChatTables(createMemoryChatTables());
  useTabsStore.setState({
    tabs: [{ id: 'tab-1', kind: 'workflow', comfyUrl: '' }],
    activeId: 'tab-1',
  });
  stop = startChatPersist();
});

afterEach(async () => {
  stop();
  await settleChatWrites();
  installBrowserChatTables(null);
  useChatStore.setState({ chats: {}, places: {}, saveStates: {}, pending: {}, drafts: {} });
});

async function save(id: string, updatedAt: number, forkedFrom?: string): Promise<void> {
  await saveChatTo(id, chat(TURNS, { name: id, updatedAt, forkedFrom }), BROWSER);
}

async function fork(id: string): Promise<string> {
  expect(await forkChat(id, 'a1')).toBe('done');
  const { tabs, activeId } = useTabsStore.getState();
  return tabs.find((tab) => tab.id === activeId)?.chatId ?? '';
}

async function metaOf(id: string): Promise<{ forkedFrom: string | undefined; updatedAt: number }> {
  const found = (await listChatsIn(BROWSER)).find((meta) => meta.id === id);
  return { forkedFrom: found?.forkedFrom, updatedAt: found?.updatedAt ?? NaN };
}

describe('フォークする', () => {
  it('孫は子を元として持ち、名前は大元の名前に番号を付ける', async () => {
    await save('trip', 1);
    await openChat('trip', BROWSER);
    const child = await fork('trip');
    const second = await fork('trip');
    const grand = await fork(second);

    expect((await metaOf(child)).forkedFrom).toBe('trip');
    expect((await metaOf(grand)).forkedFrom).toBe(second);
    const names = [child, second, grand].map((id) => useChatStore.getState().chats[id]?.name);
    expect(names).toEqual(['trip のフォーク', 'trip のフォーク 2', 'trip のフォーク 3']);
  });

  it('名前を変えたフォークからは、変えた名前をもとに付ける', async () => {
    await save('trip', 1);
    await openChat('trip', BROWSER);
    const child = await fork('trip');
    await renameChat(child, BROWSER, 'sea');
    const grand = await fork(child);
    expect(useChatStore.getState().chats[grand]?.name).toBe('sea のフォーク');
  });
});

describe('元の会話を消す', () => {
  it('途中を消すと、開いていない直下の会話を大元へ付け替える', async () => {
    await save('root', 10);
    await save('child', 20, 'root');
    await save('grand', 30, 'child');
    expect(await deleteChat('child')).toBe('done');
    expect(await metaOf('grand')).toEqual({ forkedFrom: 'root', updatedAt: 30 });
    expect((await loadChatFrom('grand', BROWSER))?.forkedFrom).toBe('root');
  });

  it('大元を消すと、開いている会話も含めて独立させ、まとまりの時刻に揃える', async () => {
    await save('root', 10);
    await save('open', 20, 'root');
    await save('closed', 90, 'root');
    await openChat('open', BROWSER);
    expect(await deleteChat('root')).toBe('done');
    expect(await metaOf('closed')).toEqual({ forkedFrom: undefined, updatedAt: 90 });
    expect(await metaOf('open')).toEqual({ forkedFrom: undefined, updatedAt: 89 });
    expect(useChatStore.getState().chats.open?.forkedFrom).toBeUndefined();
  });
});

describe('切り離す・写す', () => {
  it('切り離すと元の記録だけが消え、中身と名前は残る', async () => {
    await save('root', 10);
    await save('child', 20, 'root');
    expect(await detachFork('child')).toBe('done');
    const loaded = await loadChatFrom('child', BROWSER);
    expect(loaded?.forkedFrom).toBeUndefined();
    expect([loaded?.name, loaded?.messages.length]).toEqual(['child', 2]);
  });

  it('バックアップの形では元の id が残り、複製とファイルから開いた会話では外れる', async () => {
    const forked = chat(TURNS, { name: 'child', forkedFrom: 'root' });
    const text = serializeConversations([{ id: 'child', chat: forked }]);
    expect(parseConversations(JSON.parse(text)).chats[0]?.forkedFrom).toBe('root');

    await save('root', 10);
    await save('child', 20, 'root');
    expect(await duplicateChat('child', BROWSER)).toBe('done');
    await importChatFile(new File([text], 'a.json'));
    const forks = (await listChatsIn(BROWSER)).filter((meta) => meta.forkedFrom !== undefined);
    expect(forks.map((meta) => meta.id)).toEqual(['child']);
  });
});
