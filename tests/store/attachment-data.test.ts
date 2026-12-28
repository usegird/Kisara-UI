// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { BROWSER_PLACE, type Chat } from '@/chat/types';
import { forgetAttachmentMemory } from '@/store/persist/attachment-data';
import {
  createMemoryChatTables,
  installBrowserChatTables,
  loadChatFrom,
  removeChatFrom,
  saveChatTo,
  type BrowserChatTables,
} from '@/store/persist/chat-repo';
import { useChatStore } from '@/store/use-chat-store';

import { chat, chatMessage } from '../helpers/llm';

const png = 'data:image/png;base64,iVBORw0KGgo=';
const KEY = 'kisaraui.attachments:c1';
const pictured = chat([
  chatMessage('u1', 'user', ['see'], 0, [png]),
  chatMessage('a1', 'assistant', ['A']),
]);

let tables: BrowserChatTables;

beforeEach(() => {
  tables = createMemoryChatTables();
  installBrowserChatTables(tables);
});

afterEach(() => {
  sessionStorage.clear();
  forgetAttachmentMemory();
  installBrowserChatTables(null);
  useChatStore.setState({ chats: {}, places: {}, saveStates: {}, pending: {}, drafts: {} });
});

async function reload(): Promise<Chat | null> {
  forgetAttachmentMemory();
  return loadChatFrom('c1', BROWSER_PLACE);
}

function urlsOf(value: Chat | null): (string | undefined)[] {
  return (value?.messages[0]?.candidates[0]?.attachments ?? []).map((item) => item.data);
}

describe('添えた画像の置き場', () => {
  it('IndexedDB の会話には書かず、読み込み直すと戻る', async () => {
    await saveChatTo('c1', pictured, BROWSER_PLACE);
    expect(JSON.stringify(await tables.chats.get('c1'))).not.toContain(png);
    expect(urlsOf(await reload())).toEqual([png]);
  });

  it('タブを閉じて開き直すと、名前だけが残る', async () => {
    await saveChatTo('c1', pictured, BROWSER_PLACE);
    sessionStorage.clear();
    const opened = await reload();
    expect(urlsOf(opened)).toEqual([undefined]);
    expect(opened?.messages[0]?.candidates[0]?.attachments?.[0]?.name).toBe('a.png');
  });

  it('要約を置いて書くと、縮めた発言の中身が消える', async () => {
    await saveChatTo('c1', pictured, BROWSER_PLACE);
    useChatStore.getState().put('c1', pictured);
    useChatStore.getState().applySummary('c1', { content: 'S', upTo: 'u1' });
    const summarized = useChatStore.getState().chats.c1;
    if (summarized === undefined) throw new Error('会話が無い');
    await saveChatTo('c1', summarized, BROWSER_PLACE);
    expect(sessionStorage.getItem(KEY)).toBeNull();
    expect(urlsOf(await reload())).toEqual([undefined]);
  });

  it('会話を消すと中身も消す', async () => {
    await saveChatTo('c1', pictured, BROWSER_PLACE);
    await removeChatFrom('c1', BROWSER_PLACE);
    expect(sessionStorage.getItem(KEY)).toBeNull();
  });

  it('上限を超える分は、古い画像から sessionStorage に置かない（開いている間は残る）', async () => {
    const [old, recent] = ['A', 'B'].map((letter) => png + letter.repeat(2_500_000));
    const large = chat([chatMessage('u1', 'user', ['see'], 0, [old ?? '', recent ?? ''])]);
    await saveChatTo('c1', large, BROWSER_PLACE);
    expect(urlsOf(await loadChatFrom('c1', BROWSER_PLACE)).every(Boolean)).toBe(true);
    const urls = urlsOf(await reload());
    expect(urls[0]).toBeUndefined();
    expect(urls[1]?.length).toBe(recent?.length);
  });
});
