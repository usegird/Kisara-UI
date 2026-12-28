import { describe, expect, it } from 'vitest';

import { blankDictionaryEntry } from '@/chat/dictionary';
import type { LoreEntry } from '@/chat/lore';
import { applyEdit, type EditChange, type EditTarget } from '@/chat/prompt-edit';
import { MEMORY_PRIORITY } from '@/chat/prompt-edit-dictionary';

import { sampleComposition } from '../helpers/llm';

const target = (patch: Partial<EditTarget> = {}): EditTarget => ({
  prompt: sampleComposition(),
  character: null,
  lorebooks: [],
  globals: [],
  ...patch,
});

const withMemory = (entries: readonly LoreEntry[] = []): EditTarget =>
  target({ globals: [{ id: '#memory', name: '#memory', entries, createdAt: 0, updatedAt: 0 }] });

const write = (patch: Partial<EditChange> = {}): EditChange =>
  ({
    target: 'dictionary',
    scope: 'global',
    dictionary: '#memory',
    action: 'add',
    entry: null,
    current: '',
    keys: ['tea'],
    content: 'The user likes tea.',
    constant: false,
    comment: 'Likes tea',
    enabled: true,
    ...patch,
  }) as EditChange;

const apply = (changes: readonly EditChange[], base = target()) =>
  applyEdit(
    base,
    { title: '', changes },
    {
      newId: () => 'n',
      lorebookName: 'Book',
      itemIdAt: () => null,
      memory: { today: '2026-01-01' },
    },
  );

describe('記憶の辞書', () => {
  it('書いた日を題の頭に付け、近似の印・確率 100・高い優先度で足す', () => {
    const memory = apply([write()], withMemory()).next.globals[0];
    expect(memory?.entries[0]).toMatchObject({
      comment: '2026-01-01 Likes tea',
      probability: 100,
      priority: MEMORY_PRIORITY,
      keys: ['tea'],
      secondaryKeys: [],
      semantic: true,
    });
  });

  it('直すときは書いた日を付け直し、今の題は日付の有無を問わずに比べる', () => {
    const entry = { ...blankDictionaryEntry(), comment: '2025-12-31 Likes tea', content: 'Old' };
    const update = write({ action: 'update', entry: 1, current: 'Likes tea', content: 'New' });
    const after = apply([update], withMemory([entry])).next.globals[0]?.entries[0];
    expect(after).toMatchObject({ comment: '2026-01-01 Likes tea', content: 'New' });
  });

  it('番号の無い直す案は、同じ題の項目が 1 つだけのときに当てる', () => {
    const entry = { ...blankDictionaryEntry(), comment: 'Tea', content: 'Old' };
    const update = write({ action: 'update', entry: null, current: 'Tea', content: 'New' });
    const run = (entries: readonly (typeof entry)[]) => apply([update], withMemory(entries));
    expect(run([entry]).next.globals[0]?.entries[0]?.content).toBe('New');
    expect(run([entry, entry]).skips).toEqual([{ at: 0, reason: 'entryMismatch' }]);
  });
});

describe('同じ題の項目を足す案', () => {
  it('同じ辞書に同じ題があれば、足さずに書いた欄を替え、替えた位置を返す', () => {
    const entry = { ...blankDictionaryEntry(), comment: 'Ch 1', keys: ['Ch 1'], content: 'Old' };
    const base = target({ lorebooks: [{ id: 'b', name: 'Chapters', entries: [entry] }] });
    const again = write({
      scope: 'chat',
      dictionary: 'Chapters',
      comment: ' Ch  1',
      content: 'New',
    });
    const second = write({ scope: 'chat', dictionary: 'Chapters', comment: 'Ch 2' });
    const result = apply([again, second], base);
    const entries = result.next.lorebooks?.[0]?.entries ?? [];
    expect(entries.map((item) => item.content)).toEqual(['New', 'The user likes tea.']);
    expect(result.replaced).toEqual([0]);
  });
});

describe('全体の追加辞書', () => {
  it('全体で有効にした辞書のうち、その名前の 1 冊に書き、無ければ当てない（作らない）', () => {
    const globals = [{ id: 'g1', name: 'World', entries: [], createdAt: 0, updatedAt: 0 }];
    const into = apply([write({ scope: 'global', dictionary: 'World' })], target({ globals }));
    expect(into.next.globals[0]?.entries).toHaveLength(1);
    expect(into.next.lorebooks).toEqual([]);
    const missing = apply([write({ scope: 'global', dictionary: 'Other' })], target({ globals }));
    expect(missing.skips.map((skip) => skip.reason)).toEqual(['noDictionary']);
  });
});
