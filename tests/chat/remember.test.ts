import { describe, expect, it } from 'vitest';

import {
  asksToRemember,
  parseRemembered,
  REMEMBER_MESSAGES,
  rememberMessages,
  rememberRange,
} from '@/chat/remember';

import { chat, chatTurns, contentText, loreEntry } from '../helpers/llm';

const SOURCES = { charName: 'Bot', userName: 'User', markerText: () => '' };
const TEA = loreEntry({ comment: '2025-12-31 Tea', keys: ['tea'], content: 'Likes tea' });

describe('記憶の頼みの言葉', () => {
  it.each([
    'そばアレルギーなんだ。覚えておいて',
    '誕生日は 11 月 3 日。覚えてね',
    'これは覚えといて。',
    'さっきのパソコンのこと、記憶しておいて',
    '忘れないようにメモして',
    '忘れないでね',
    'Remember that I am allergic to buckwheat',
    'Please remember my birthday',
    "Don't forget I moved to Sendai",
    '请记住我对荞麦过敏',
  ])('頼みとして拾う: %s', (text) => {
    expect(asksToRemember(text)).toBe(true);
  });

  it.each([
    'この前話した映画の名前、覚えてる？',
    '覚えていますか',
    '私の誕生日を覚えてますか？',
    '英単語を覚えるコツを教えて',
    '記憶力って鍛えられるの？',
    'Do you remember my birthday?',
    'I remember that day well',
    'メモしている内容を見せて',
    '覚えてくれてありがとう',
  ])('頼みと数えない: %s', (text) => {
    expect(asksToRemember(text)).toBe(false);
  });
});

describe('抜き出しに渡すもの', () => {
  const build = (base: ReturnType<typeof chat>, text: string, limit: number | null) =>
    rememberMessages(
      {
        chat: base,
        entries: [TEA],
        sources: SOURCES,
        request: { kind: 'command', text },
        today: '2026-01-01',
      },
      { limit, ratio: 1 },
    )
      .map(contentText)
      .join('\n');

  it('新しい発言だけを渡し、/purge より前は渡さない', () => {
    const long = chat(chatTurns(REMEMBER_MESSAGES + 4));
    expect(rememberRange(long)).toEqual({ from: 4, to: REMEMBER_MESSAGES + 4 });
    expect(rememberRange({ ...long, purgedUpTo: 'm9' }).from).toBe(10);
  });

  it('今の記憶を番号・題・本文で、頼みの文と今日の日付と一緒に渡す', () => {
    const text = build(chat(chatTurns(2)), 'I like cats', null);
    expect(text).toContain('1. 2025-12-31 Tea: Likes tea');
    expect(text).toContain('<remember>\nI like cats');
    expect(text).toContain('Today is 2026-01-01');
  });

  it('上限に収まらなければ古い方から外し、最後の発言は残す', () => {
    const text = build(chat(chatTurns(6)), '', 0);
    expect(text).toContain('m5 ');
    expect(text).not.toContain('m4 ');
  });
});

describe('返った案の読み方', () => {
  const read = (operations: unknown, entries = [TEA]) =>
    parseRemembered(`\`\`\`json\n${JSON.stringify({ operations })}\n\`\`\``, entries);

  it('足す案と、番号の先の題を添えた直す案を読む', () => {
    const changes = read([
      { action: 'add', comment: 'Cat', keywords: ['cat'], content: 'Has a cat' },
      { action: 'update', entry: 1, comment: '', keywords: [], content: 'Likes green tea' },
    ]);
    expect(changes?.[0]).toMatchObject({ action: 'add', dictionary: '#memory', comment: 'Cat' });
    expect(changes?.[1]).toMatchObject({ action: 'update', entry: 1, current: '2025-12-31 Tea' });
    expect(changes?.[1]).not.toHaveProperty('comment');
    expect(changes?.[1]).not.toHaveProperty('keys');
  });

  it('1 本の文字列のキーワードを分け、欠けた題とキーワードを補う', () => {
    const changes = read([
      { action: 'add', comment: 'Cat', keywords: '猫、ミケ, cat', content: 'Has a cat' },
      { action: 'add', content: 'Has a dog' },
      { action: 'update', entry: 9, content: 'Likes coffee' },
    ]);
    expect(changes?.[0]).toMatchObject({ keys: ['猫', 'ミケ', 'cat'] });
    expect(changes?.[1]).toMatchObject({ comment: 'Has a dog', keys: ['Has a dog'] });
    expect(changes?.[2]).toMatchObject({ action: 'add', content: 'Likes coffee' });
  });

  it('今と同じ本文に直す案は読まない（書いた日を付け直さない）', () => {
    expect(read([{ action: 'update', entry: 1, comment: 'Tea', content: 'Likes tea' }])).toEqual(
      [],
    );
  });

  it('消す案と本文の無い案は読まず、覚える事が無ければ空、JSON でなければ null', () => {
    expect(
      read([
        { action: 'remove', entry: 1 },
        { action: 'add', comment: 'x' },
      ]),
    ).toEqual([]);
    expect(read([])).toEqual([]);
    expect(parseRemembered('覚えました。', [])).toBeNull();
    expect(parseRemembered('{"operations":[{"action":"add"', [])).toBeNull();
  });
});
