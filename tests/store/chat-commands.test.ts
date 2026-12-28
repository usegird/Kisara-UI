import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { installLlmPort } from '@/store/ports/llm-port';
import { useChatStore } from '@/store/use-chat-store';
import { useChatSummaryStore } from '@/store/use-chat-summary-store';
import { useLlmProfilesStore } from '@/store/use-llm-profiles-store';

import {
  chat,
  chatMessage,
  chatTurns,
  fakeLlmPort,
  profile,
  setDefaultLlm,
  type FakeLlmPort,
} from '../helpers/llm';

let port: FakeLlmPort;
const SUMMARIZE = useChatSummaryStore.getState().summarize;

beforeEach(() => {
  port = fakeLlmPort();
  installLlmPort(port);
  useLlmProfilesStore.setState({ profiles: [profile()] });
  useChatStore.setState({ chats: {}, places: {}, saveStates: {}, pending: {}, drafts: {} });
  const messages = [chatMessage('u1', 'user', ['q']), chatMessage('a1', 'assistant', ['a'])];
  useChatStore.getState().put('c1', chat(messages));
  setDefaultLlm();
});

afterEach(() => {
  useChatSummaryStore.setState({ summarize: SUMMARIZE });
  useChatStore.getState().unload('c1');
  vi.restoreAllMocks();
});

describe('入力欄のコマンド', () => {
  it('/purge は送らずに印を付けて打ちかけを空にし、取り消すと外す', () => {
    const store = useChatStore.getState();
    store.setDraft('c1', '/purge');
    store.send('c1');
    expect(port.requests).toHaveLength(0);
    expect(useChatStore.getState().chats.c1?.purgedUpTo).toBe('a1');
    expect(useChatStore.getState().drafts.c1).toBe('');
    useChatStore.getState().unpurge('c1');
    expect(useChatStore.getState().chats.c1?.purgedUpTo).toBeUndefined();
  });

  it('/compact は会話の要約を呼び、後ろの文を要約の仕方として渡す', () => {
    const summarize = vi
      .spyOn(useChatSummaryStore.getState(), 'summarize')
      .mockResolvedValue({ kind: 'skipped' });
    useChatSummaryStore.setState({ summarize });
    useChatStore.getState().setDraft('c1', '/compact');
    useChatStore.getState().send('c1');
    expect(summarize).toHaveBeenLastCalledWith('c1', '');
    useChatStore.getState().setDraft('c1', '/compact 人物ごとに箇条書きで');
    useChatStore.getState().send('c1');
    expect(summarize).toHaveBeenLastCalledWith('c1', '人物ごとに箇条書きで');
    expect(port.requests).toHaveLength(0);
  });
});

describe('コマンドの結果の行', () => {
  const notes = () => useChatStore.getState().chats.c1?.commandNotes;
  const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

  it('/compact で要約を書いたら、送った時点の最後の発言の下に縮めた文字数を残す', async () => {
    useChatStore.getState().put('c1', chat(chatTurns(6)));
    const last = useChatStore.getState().chats.c1?.messages.at(-1)?.id;
    useChatStore.getState().setDraft('c1', '/compact');
    useChatStore.getState().send('c1');
    port.emit({ kind: 'delta', content: '要約😀', reasoning: '' });
    port.finish();
    await settle();
    const note = notes()?.[0];
    expect(note).toMatchObject({ kind: 'compacted', afterId: last, to: 3 });
    expect(note?.kind === 'compacted' && note.from > note.to).toBe(true);
  });

  it('縮める発言が無ければ「要約するものがありませんでした」の行を残し、何も送らない', async () => {
    useChatStore.getState().setDraft('c1', '/compact');
    useChatStore.getState().send('c1');
    await settle();
    expect(notes()).toEqual([{ kind: 'nothing-to-compact', afterId: 'a1' }]);
    expect(port.requests).toHaveLength(0);
  });

  it('要約に失敗したら行を残さない', async () => {
    useChatStore.getState().put('c1', chat(chatTurns(6)));
    useChatStore.getState().setDraft('c1', '/compact');
    useChatStore.getState().send('c1');
    port.finish({ ok: false, failure: { kind: 'server', status: 500 } });
    await settle();
    expect(notes()).toBeUndefined();
  });

  it('クリアすると、それまでの行を消して発言の並びの上に消去の行だけを残す', () => {
    useChatStore.getState().update('c1', {
      commandNotes: [{ kind: 'nothing-to-compact', afterId: 'a1' }],
    });
    useChatStore.getState().clear('c1');
    expect(notes()).toEqual([{ kind: 'cleared', afterId: null }]);
  });
});

describe('/purge の後ろの文', () => {
  it('印を付けてから、後ろの文を発言として送る', async () => {
    useChatStore.getState().setDraft('c1', '/purge\nNew start');
    useChatStore.getState().send('c1');
    expect(useChatStore.getState().chats.c1?.purgedUpTo).toBe('a1');
    await vi.waitFor(() => expect(port.requests).toHaveLength(1));
    const sent = JSON.stringify(port.requests[0]?.messages ?? []);
    expect(sent).toContain('New start');
    expect(sent).not.toContain('"q"');
  });
});

describe('存在しないコマンド', () => {
  it('送らずに入力欄の文を残す（会話には何も足さない）', () => {
    useChatStore.getState().setDraft('c1', '/comapct');
    useChatStore.getState().send('c1');
    expect(port.requests).toHaveLength(0);
    expect(useChatStore.getState().drafts.c1).toBe('/comapct');
    expect(useChatStore.getState().chats.c1?.commandNotes).toBeUndefined();
  });
});
