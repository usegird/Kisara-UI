import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { memoryTable, type ChatTable } from '@/store/persist/chat-repo';
import { installLlmPort } from '@/store/ports/llm-port';
import { canUndoMemory, useChatMemoryStore } from '@/store/use-chat-memory-store';
import { useChatStore } from '@/store/use-chat-store';
import { installDictionaryTable, useDictionariesStore } from '@/store/use-dictionaries-store';
import { useLlmProfilesStore } from '@/store/use-llm-profiles-store';
import { useSettingsStore } from '@/store/use-settings-store';

import {
  chat,
  chatMessage,
  fakeLlmPort,
  loreEntry,
  profile,
  setDefaultLlm,
  type FakeLlmPort,
} from '../helpers/llm';

let port: FakeLlmPort;
let table: ChatTable;

const current = () => useChatStore.getState().chats.c1;
const memory = () => useDictionariesStore.getState().dictionaries['#memory'];
const sharedIds = (id = 'c1') => useChatStore.getState().chats[id]?.sharedDictionaryIds;
const state = () => useChatMemoryStore.getState().states.c1;
const requested = (count: number) => vi.waitFor(() => expect(port.requests).toHaveLength(count));
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

async function answer(content: string): Promise<void> {
  port.emit({ kind: 'delta', content, reasoning: '' });
  port.finish();
  await settle();
}

const added = (comment: string): string =>
  JSON.stringify({
    operations: [{ action: 'add', comment, keywords: [comment], content: `About ${comment}` }],
  });

function send(text: string): void {
  useChatStore.getState().setDraft('c1', text);
  useChatStore.getState().send('c1');
}

beforeEach(() => {
  table = memoryTable();
  installDictionaryTable(table);
  useDictionariesStore.setState({ dictionaries: {}, loaded: true });
  port = fakeLlmPort();
  installLlmPort(port);
  useLlmProfilesStore.setState({ profiles: [profile()] });
  useChatStore.setState({ chats: {}, places: {}, saveStates: {}, pending: {}, drafts: {} });
  useChatMemoryStore.setState({ states: {}, undos: {} });
  const messages = [chatMessage('u1', 'user', ['q']), chatMessage('a1', 'assistant', ['a'])];
  useChatStore.getState().put('c1', chat(messages));
  setDefaultLlm();
  useSettingsStore.setState({ chatPromptEditTools: true });
});

afterEach(() => {
  useChatStore.getState().unload('c1');
  useSettingsStore.setState({ chatPromptEditTools: false });
  installDictionaryTable(null);
});

describe('/remember', () => {
  it('発言にせずに抜き出させ、書いた題の行を最後の発言の下に残す', async () => {
    send('/remember I have a cat');
    await requested(1);
    expect(state()?.kind).toBe('running');
    expect(JSON.stringify(port.requests[0]?.messages)).toContain('I have a cat');
    await answer(added('Cat'));
    expect(memory()?.entries[0]).toMatchObject({ content: 'About Cat', semantic: true });
    expect(sharedIds()).toEqual(['#memory']);
    expect(current()?.lorebooks ?? []).toEqual([]);
    expect(await table.get('#memory')).toMatchObject({ id: '#memory', name: '#memory' });
    expect(current()?.commandNotes).toMatchObject([
      { kind: 'remembered', afterId: 'a1', titles: ['Cat'] },
    ]);
    expect(current()?.messages).toHaveLength(2);
    expect(state()).toBeUndefined();
  });

  it('覚える事が無ければその行だけを残し、辞書を作らない', async () => {
    send('/remember');
    await requested(1);
    await answer('{"operations":[]}');
    expect(memory()).toBeUndefined();
    expect(sharedIds()).toBeUndefined();
    expect(current()?.commandNotes).toEqual([{ kind: 'nothing-to-remember', afterId: 'a1' }]);
  });

  it('読めない返事と失敗は何も書かずに知らせ、次の発言で消す', async () => {
    send('/remember');
    await requested(1);
    await answer('覚えました。');
    expect(state()).toEqual({ kind: 'failed', failure: { kind: 'bad-response' } });
    expect(current()?.commandNotes).toBeUndefined();
    send('hi');
    expect(state()).toBeUndefined();
  });

  it('続けて頼むと、前の分を書き終えてから次を抜き出させる', async () => {
    send('/remember A');
    send('/remember B');
    await requested(1);
    await answer(added('A'));
    await requested(2);
    expect(JSON.stringify(port.requests[1]?.messages)).toContain('About A');
    await answer(added('B'));
    expect(memory()?.entries).toHaveLength(2);
  });

  it('ほかの会話で頼んでも同じ 1 冊に書き、その会話でも当てる。頼んでいない会話では当てない', async () => {
    useChatStore.getState().put('c2', chat([chatMessage('u1', 'user', ['q'])]));
    useChatStore.getState().put('c3', chat([]));
    send('/remember A');
    await requested(1);
    await answer(added('A'));
    void useChatMemoryStore.getState().remember('c2', { kind: 'command', text: 'B' });
    await requested(2);
    expect(JSON.stringify(port.requests[1]?.messages)).toContain('About A');
    await answer(added('B'));
    expect(memory()?.entries).toHaveLength(2);
    expect(sharedIds('c2')).toEqual(['#memory']);
    expect(sharedIds('c3')).toBeUndefined();
    useChatStore.getState().unload('c2');
    useChatStore.getState().unload('c3');
  });

  it('抜き出している間にほかのブラウザのタブが書いた記憶を消さずに足す', async () => {
    send('/remember A');
    await requested(1);
    const other = { id: '#memory', name: '#memory', entries: [loreEntry({ content: 'Other' })] };
    await table.put('#memory', { ...other, createdAt: 1, updatedAt: 1 });
    await answer(added('A'));
    expect(memory()?.entries.map((entry) => entry.content)).toEqual(['Other', 'About A']);
    await vi.waitFor(async () =>
      expect(await table.get('#memory')).toMatchObject({ entries: memory()?.entries }),
    );
  });

  it('抜き出している間に閉じた会話には何も書かない', async () => {
    send('/remember A');
    await requested(1);
    useChatStore.getState().unload('c1');
    await answer(added('A'));
    expect(current()).toBeUndefined();
    expect(state()).toBeUndefined();
  });
});

describe('「覚えて」と書いた発言', () => {
  it('返答を受け取り終えてから抜き出させ、返答の下に行を残す', async () => {
    send('猫を飼ってる。覚えておいて');
    await requested(1);
    expect(JSON.stringify(port.requests[0]?.tools)).not.toContain('write_dictionary');
    await answer('はい');
    await requested(2);
    await answer(added('Cat'));
    const last = current()?.messages.at(-1);
    expect(current()?.commandNotes).toMatchObject([{ kind: 'remembered', afterId: last?.id }]);
    useChatStore.getState().regenerate('c1');
    await requested(3);
    await answer('はい、わかりました');
    expect(port.requests).toHaveLength(3);
  });

  it.each([
    ['頼みの言葉が無い', '猫を飼ってる', true, true],
    ['構成/辞書の更新を切っている', '覚えておいて', false, true],
    ['返答に失敗した', '覚えておいて', true, false],
  ])('%s なら抜き出させない', async (_name, text, on, ok) => {
    useSettingsStore.setState({ chatPromptEditTools: on });
    send(text);
    await requested(1);
    if (ok) await answer('はい');
    else port.finish({ ok: false, failure: { kind: 'server', status: 500 } });
    await settle();
    expect(port.requests).toHaveLength(1);
  });
});

describe('元に戻す', () => {
  const noteId = (): string => {
    const note = current()?.commandNotes?.at(-1);
    return note?.kind === 'remembered' ? note.id : '';
  };
  const undoable = (): boolean =>
    canUndoMemory(memory(), useChatMemoryStore.getState().undos.c1, noteId());

  it('書く直前の項目に戻して行を消す。初めて書いた分なら辞書ごと外す', async () => {
    send('/remember A');
    await requested(1);
    await answer(added('A'));
    const first = memory()?.entries;
    send('/remember B');
    await requested(2);
    await answer(added('B'));
    useChatMemoryStore.getState().undo('c1', noteId());
    expect(memory()?.entries).toBe(first);
    expect(sharedIds()).toEqual(['#memory']);
    expect(current()?.commandNotes).toHaveLength(1);

    useDictionariesStore.getState().remove('#memory');
    useChatStore.getState().update('c1', { sharedDictionaryIds: undefined, commandNotes: [] });
    await settle();
    send('/remember C');
    await requested(3);
    await answer(added('C'));
    useChatMemoryStore.getState().undo('c1', noteId());
    expect(memory()).toBeUndefined();
    expect(sharedIds()).toBeUndefined();
  });

  it('書いた後に記憶の辞書を変えたら戻さない（直した分を失わない）', async () => {
    send('/remember A');
    await requested(1);
    await answer(added('A'));
    expect(undoable()).toBe(true);
    useDictionariesStore.getState().update('#memory', { entries: [loreEntry()] });
    expect(undoable()).toBe(false);
    useChatMemoryStore.getState().undo('c1', noteId());
    expect(memory()?.entries).toHaveLength(1);
  });
});
