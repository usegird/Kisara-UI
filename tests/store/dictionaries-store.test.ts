import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { EMPTY_CHARACTER } from '@/chat/card';
import { promoteLorebook } from '@/store/chat/promote-lorebook';
import { memoryTable, type ChatTable } from '@/store/persist/chat-repo';
import { sourcesOf, useChatStore } from '@/store/use-chat-store';
import { installDictionaryTable, useDictionariesStore } from '@/store/use-dictionaries-store';
import { installPresetTable, usePresetsStore } from '@/store/use-presets-store';

import { chat, chatMessage, loreEntry } from '../helpers/llm';

let presetTable: ChatTable;

beforeEach(() => {
  presetTable = memoryTable();
  installPresetTable(presetTable);
  installDictionaryTable(memoryTable());
  usePresetsStore.setState({ presets: {}, loaded: true });
  useDictionariesStore.setState({ dictionaries: {}, loaded: true });
});

afterEach(() => {
  installPresetTable(null);
  installDictionaryTable(null);
});

describe('会話の辞書を共通の辞書に変える', () => {
  it('共通の辞書に足してチェックを入れ、会話の並びから外す。同じ中身の共通の辞書があればそれを使う', () => {
    const entries = [loreEntry({ keys: ['castle'], content: 'C.' })];
    useChatStore.setState({
      chats: {
        c1: chat([], { lorebooks: [{ id: 'b1', name: 'Book', entries, scanDepth: 4 }] }),
        c2: chat([], { lorebooks: [{ id: 'b2', name: 'Copy', entries }] }),
      },
    });
    promoteLorebook('c1', 'b1');
    const [shared] = Object.values(useDictionariesStore.getState().dictionaries);
    expect(shared).toMatchObject({ name: 'Book', entries, scanDepth: 4 });
    expect(useChatStore.getState().chats.c1?.sharedDictionaryIds).toEqual([shared?.id]);
    expect(useChatStore.getState().chats.c2?.sharedDictionaryIds).toBeUndefined();
    expect(useChatStore.getState().chats.c1?.lorebooks).toEqual([]);

    promoteLorebook('c2', 'b2');
    expect(Object.keys(useDictionariesStore.getState().dictionaries)).toHaveLength(1);
    expect(useChatStore.getState().chats.c2?.lorebooks).toEqual([]);
  });
});

describe('会話の中に残る #memory を共通の辞書に変える', () => {
  it('記憶の辞書と同じ名前にならないよう、先頭の # を外す', () => {
    const entries = [loreEntry({ keys: ['tea'], content: 'T.' })];
    const lorebooks = [{ id: '#memory', name: '#memory', entries }];
    useChatStore.setState({ chats: { c1: chat([], { lorebooks }) } });
    promoteLorebook('c1', '#memory');
    const names = Object.values(useDictionariesStore.getState().dictionaries).map((d) => d.name);
    expect(names).toEqual(['memory']);
  });
});

describe('消す', () => {
  it('一覧から外す。会話が当てていても、当てるときに飛ばす', () => {
    const { dictionary } = useDictionariesStore
      .getState()
      .adopt('book', [loreEntry({ keys: ['castle'], content: 'C.' })]);
    useDictionariesStore.getState().remove(dictionary.id);
    expect(useDictionariesStore.getState().dictionaries[dictionary.id]).toBeUndefined();
    const talk = chat([chatMessage('u1', 'user', ['the castle'])], {
      sharedDictionaryIds: [dictionary.id],
    });
    expect(sourcesOf(talk).markerText('additionalInfo')).toBe('');
  });
});

describe('カードのロアブック', () => {
  const book = { entries: [{ keys: ['castle'], content: 'A castle.' }] };

  it('カードのロアブックはプリセットの中に持ち、追加辞書の表には足さない', async () => {
    const preset = await usePresetsStore
      .getState()
      .addCard({ spec: 'chara_card_v2', data: { name: 'A', character_book: book } }, null);
    expect(preset.lorebooks[0]?.entries.map((entry) => entry.content)).toEqual(['A castle.']);
    expect(useDictionariesStore.getState().dictionaries).toEqual({});
  });
});

describe('会話に当てる出どころ', () => {
  const talk = (patch: Parameters<typeof chat>[1] = {}) =>
    chat([chatMessage('u1', 'user', ['the castle'])], patch);
  const sent = (patch: Parameters<typeof chat>[1] = {}) =>
    sourcesOf(talk(patch)).markerText('additionalInfo');

  it('共通の辞書は既定では当てず、会話でチェックを入れればプリセットの無い会話にも当たる', () => {
    const { dictionary } = useDictionariesStore
      .getState()
      .adopt('g', [loreEntry({ keys: ['castle'], content: 'Global.' })]);
    expect(sent()).toBe('');
    expect(sent({ sharedDictionaryIds: [dictionary.id] })).toBe('Global.');
  });

  it('全体の辞書が先、会話の個別追加辞書が後（並びの順）。送るときはプリセットを読まない', () => {
    const global = useDictionariesStore
      .getState()
      .adopt('g', [loreEntry({ keys: ['castle'], content: 'Global.' })]).dictionary;
    const on = { sharedDictionaryIds: [global.id] };
    const own = { id: 'b1', name: '', entries: [loreEntry({ keys: ['castle'], content: 'Own.' })] };
    const lorebooks = [own];
    usePresetsStore.getState().add('P', EMPTY_CHARACTER, null, lorebooks);
    expect(sent({ ...on, presetName: 'P', lorebooks })).toBe('Global.\n\nOwn.');
    expect(sent({ ...on, presetName: 'P' })).toBe('Global.');
    expect(sent({ ...on, presetName: 'gone', lorebooks })).toBe('Global.\n\nOwn.');
    const second = {
      id: 'b2',
      name: '',
      entries: [loreEntry({ keys: ['castle'], content: 'Two.' })],
    };
    expect(sent({ ...on, lorebooks: [own, second] })).toBe('Global.\n\nOwn.\n\nTwo.');
    expect(sent({ ...on, lorebooks: [{ ...own, off: true }, second] })).toBe('Global.\n\nTwo.');
  });
});
