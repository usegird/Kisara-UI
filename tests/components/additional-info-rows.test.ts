import { describe, expect, it } from 'vitest';

import type { Dictionary } from '@/chat/dictionary';
import { appendTurn } from '@/chat/edit';
import { chatLore, withLore } from '@/chat/lore';
import type { LoreReason } from '@/chat/lore-match';
import { NO_SOURCES } from '@/chat/macros';
import { buildChatRequest } from '@/chat/request';
import { loreRows, type AdditionalInfoRow } from '@/components/llm/prompt/additional-info-rows';

import { chat, chatMessage, contentText, llm, loreEntry } from '../helpers/llm';

function dictionary(id: string, name: string, entries: Dictionary['entries']): Dictionary {
  return { id, name, entries, createdAt: 0, updatedAt: 0 };
}

const text = (row: AdditionalInfoRow): string => {
  switch (row.kind) {
    case 'entry':
      return `${row.dictionary}: ${row.entry.content} (${row.role})`;
    case 'overBudget':
      return `予算外 ${row.names.join(' / ')}`;
    case 'history':
      return `履歴 ${row.count} 件`;
    case 'message':
      return 'メッセージ';
  }
};

const CONSTANT: LoreReason = { kind: 'constant' };
const resultOf = (hits: Readonly<Record<string, readonly number[]>>) => ({
  reasons: new Map(
    Object.entries(hits).map(([id, at]) => [id, new Map(at.map((index) => [index, CONSTANT]))]),
  ),
  overBudget: new Map<string, ReadonlySet<number>>(),
});

describe('追加辞書の一覧', () => {
  const aria = dictionary('aria', 'アリア', [
    loreEntry({ content: '門番', order: 2 }),
    loreEntry({ content: '疲れ', depth: { depth: 2, role: 'system' } }),
    loreEntry({ content: '口調', depth: { depth: 0, role: 'user' } }),
    loreEntry({ content: '当たらない' }),
  ]);
  const slang = dictionary('slang', 'ネットスラング', [loreEntry({ content: 'ぴえん' })]);

  it('印の項目は追加辞書の一覧に、差し込む項目は会話履歴の中に送る順で並べる。プリセットのロアブックは全体の辞書の後', () => {
    const rows = loreRows({
      own: [aria],
      dictionaries: { slang },
      enabledIds: ['slang'],
      result: resultOf({ aria: [0, 1, 2], slang: [0] }),
      ratio: 1,
      historyCount: 6,
    });
    expect(rows.additional.map(text)).toEqual([
      'ネットスラング: ぴえん (system)',
      'アリア: 門番 (system)',
    ]);
    expect(rows.history.map(text)).toEqual([
      '履歴 4 件',
      'アリア: 疲れ (system)',
      '履歴 1 件',
      'メッセージ',
      'アリア: 口調 (user)',
    ]);
  });

  it('差し込みが無ければ会話履歴は件数の 1 行', () => {
    const rows = loreRows({
      own: [],
      dictionaries: { slang },
      enabledIds: ['slang'],
      result: resultOf({ slang: [0] }),
      ratio: 1,
      historyCount: 3,
    });
    expect(rows.additional.map(text)).toEqual(['ネットスラング: ぴえん (system)']);
    expect(rows.history.map(text)).toEqual(['履歴 2 件']);
  });

  it('行に理由と補正したトークン数を持ち、予算を超えた項目は末尾の 1 行に題を並べる', () => {
    const rows = loreRows({
      own: [
        dictionary('aria', 'アリア', [
          loreEntry({ content: '門番' }),
          loreEntry({ comment: '王都', content: '長い説明' }),
          loreEntry({ content: '一行目\n二行目', depth: { depth: 0, role: 'user' } }),
        ]),
      ],
      dictionaries: {},
      enabledIds: [],
      result: {
        reasons: new Map([['aria', new Map([[0, { kind: 'keys', keys: ['門'] }]])]]),
        overBudget: new Map([['aria', new Set([1, 2])]]),
      },
      ratio: 1.5,
      historyCount: 1,
    });
    expect(rows.additional[0]).toMatchObject({ reason: { kind: 'keys', keys: ['門'] }, tokens: 2 });
    expect(rows.additional.map(text)).toEqual([
      'アリア: 門番 (system)',
      '予算外 アリア:王都 / アリア:一行目',
    ]);
  });
});

describe('会話履歴の中の並びと送る順', () => {
  it('履歴先頭・位置 -2・位置 0 の差し込みを、送る中身と同じ順に並べる', () => {
    const entries = [
      loreEntry({ constant: true, historyStart: true, content: 'START' }),
      loreEntry({ constant: true, depth: { depth: 2, role: 'system' }, content: 'MINUS2' }),
      loreEntry({ constant: true, depth: { depth: 0, role: 'user' }, content: 'ZERO' }),
    ];
    const messages = [
      chatMessage('u1', 'user', ['U1']),
      chatMessage('a1', 'assistant', ['A1']),
      chatMessage('u2', 'user', ['U2']),
    ];
    const talk = chat(messages);
    const names = { userName: 'U', charName: 'C' };
    const lore = chatLore([{ id: 'd', entries }], talk.prompt, names, { messages, context: null });
    const sending = appendTurn(chat(messages.slice(0, -1)), {
      text: 'U2',
      userId: 'u2',
      assistantId: 'a2',
    });
    const sent = buildChatRequest(sending, llm(), withLore(NO_SOURCES, lore))
      .messages.map(contentText)
      .flatMap((content) =>
        ['START', 'U1', 'MINUS2', 'A1', 'U2', 'ZERO'].filter((label) => content.includes(label)),
      );
    expect(sent).toEqual(['START', 'U1', 'MINUS2', 'A1', 'U2', 'ZERO']);

    const rows = loreRows({
      own: [],
      dictionaries: { d: dictionary('d', '辞書', entries) },
      enabledIds: ['d'],
      result: lore,
      ratio: 1,
      historyCount: messages.length,
    });
    expect(rows.history.map(text)).toEqual([
      '辞書: START (system)',
      '履歴 1 件',
      '辞書: MINUS2 (system)',
      '履歴 1 件',
      'メッセージ',
      '辞書: ZERO (user)',
    ]);
  });
});
