import { describe, expect, it } from 'vitest';

import { blankDictionaryEntry } from '@/chat/dictionary';
import type { LoreEntry } from '@/chat/lore';
import { parseDictionaryRead, parseEditProposal } from '@/chat/prompt-edit-parse';
import {
  chatEditToolsOf,
  dictionaryReadText,
  MEMORY_INDEX_LIMIT,
  memoryIndexText,
} from '@/chat/prompt-edit-tool';

const entry = (comment: string, patch: Partial<LoreEntry> = {}): LoreEntry => ({
  ...blankDictionaryEntry(),
  comment,
  ...patch,
});

const memory = (entries: readonly LoreEntry[]) => [{ id: '#memory', name: '#memory', entries }];

const descriptionsOf = (tools: ReturnType<typeof chatEditToolsOf>): string[] =>
  tools.map((tool) => tool.function.description);

describe('会話で送るツール', () => {
  const input = { on: true, squashed: false, lorebooks: [], globals: [] };

  it('有効にしていなければ送らず、有効なら直す・書く・読むの順に送る。読むのは項目のある辞書があるときだけ', () => {
    const names = (tools: ReturnType<typeof chatEditToolsOf>): string[] =>
      tools.map((tool) => tool.function.name);
    expect(chatEditToolsOf({ ...input, on: false })).toEqual([]);
    expect(names(chatEditToolsOf(input))).toEqual(['update_prompt', 'write_dictionary']);
    expect(names(chatEditToolsOf({ ...input, lorebooks: memory([]) }))).toHaveLength(2);
    expect(names(chatEditToolsOf({ ...input, lorebooks: memory([entry('A')]) }))).toEqual([
      'update_prompt',
      'write_dictionary',
      'read_dictionary',
    ]);
    const globals = [{ name: 'World', entries: [entry('B')] }];
    expect(names(chatEditToolsOf({ ...input, globals }))).toContain('read_dictionary');
  });

  it('項目は送ったメッセージの番号で指させ、system をまとめるなら本文の一部で指させる', () => {
    expect(descriptionsOf(chatEditToolsOf(input))[0]).toContain('position of its message');
    expect(descriptionsOf(chatEditToolsOf({ ...input, squashed: true }))[0]).toContain('"find"');
  });

  it('全体で有効にした辞書があるときだけ、書き込み先と読む先に全体を選ばせる', () => {
    const scoped = (tools: ReturnType<typeof chatEditToolsOf>): boolean[] =>
      tools.slice(1).map((tool) => 'scope' in (tool.function.parameters.properties as object));
    const lorebooks = memory([entry('A')]);
    expect(scoped(chatEditToolsOf({ ...input, lorebooks }))).toEqual([false, false]);
    const globals = [{ name: 'World', entries: [entry('A')] }];
    expect(scoped(chatEditToolsOf({ ...input, globals }))).toEqual([true, true]);
  });

  it('辞書に書くツールの説明に、記憶の書き方と索引を添える', () => {
    const globals = memory([entry('Likes tea')]);
    const write = descriptionsOf(chatEditToolsOf({ ...input, globals }))[1] ?? '';
    expect(write).toContain('do not add to it');
    expect(write).toContain('1. Likes tea');
  });
});

describe('記憶の索引', () => {
  it('番号と題を 1 行ずつ、切った項目には印を付け、辞書の一覧を添える', () => {
    const shared = memory([entry('A'), entry('B', { enabled: false })]);
    const text = memoryIndexText([], [...shared, { name: 'World', entries: [entry('x')] }]);
    expect(text).toContain('1. A\n2. [off] B');
    expect(text).toContain('- #memory (global, 2 entries)');
    expect(text).toContain('- World (global, 1 entries)');
  });

  it('上限を超えたら優先度の低い項目から載せず、載せなかった数を添える', () => {
    const many = Array.from({ length: MEMORY_INDEX_LIMIT + 2 }, (_, at) =>
      entry(`E${String(at)}`, { priority: at === 0 ? 0 : 100 }),
    );
    const text = memoryIndexText([], memory(many));
    expect(text).not.toContain('1. E0\n');
    expect(text).toContain('(2 more entries not listed)');
  });
});

describe('辞書を読ませた結果', () => {
  it('項目ごとに番号・題・キーワード・本文を書き、予算を超えた後ろは番号と題だけにする', () => {
    const entries = [entry('A', { keys: ['a'], content: 'Long' }), entry('B', { content: 'X' })];
    let calls = 0;
    const text = dictionaryReadText('D', entries, () => (calls += 1) === 1);
    expect(text).toContain('1. A\n   keywords: a\n   content: Long');
    expect(text).toContain('2. B');
    expect(text).not.toContain('content: X');
    expect(text).toContain('giving their numbers in "entries"');
    expect(dictionaryReadText('None', null, () => true)).toContain('was not found');
  });

  it('番号を指せばその項目だけを元の番号のまま書き、辞書に無い番号を添える', () => {
    const entries = ['A', 'B', 'C'].map((name) => entry(name, { content: `Body ${name}` }));
    const text = dictionaryReadText('D', entries, () => true, [3, 9]);
    expect(text).toContain('3. C');
    expect(text).toContain('content: Body C');
    expect(text).not.toContain('Body A');
    expect(text).toContain('No such entries: 9');
    expect(text).not.toContain('did not fit');
  });

  it('記憶の辞書は、scope を書かなくても共通の辞書を指す', () => {
    const scopeOf = (dictionary: string) =>
      parseDictionaryRead(JSON.stringify({ dictionary }))?.scope;
    expect(scopeOf('#memory')).toBe('global');
    expect(scopeOf('Places')).toBe('chat');
    const operations = [{ action: 'remove', entry: 1, current: 'Tea', content: '' }];
    const raw = JSON.stringify({ title: 'T', dictionary: '#memory', operations });
    expect(parseEditProposal('write_dictionary', raw)?.changes[0]).toMatchObject({
      scope: 'global',
    });
  });

  it('読む番号は 1 以上の整数だけを読み、無ければ全部を読む指定にする', () => {
    const read = (entries: unknown) =>
      parseDictionaryRead(JSON.stringify({ dictionary: 'D', entries }))?.entries;
    expect(read([2, 0, 1.5, '3', 4])).toEqual([2, 4]);
    expect(read(undefined)).toEqual([]);
    expect(read('2')).toEqual([]);
  });
});
