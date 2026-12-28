import { describe, expect, it } from 'vitest';

import { MAX_HITS, searchMessages, snippetOf } from '@/chat/search';

import { chat, chatMessage } from '../helpers/llm';

describe('searchMessages', () => {
  it('すべての語を 1 つの発言に含むものだけを、大小を区別せずに当てる', () => {
    const target = chat([
      chatMessage('a', 'user', ['Red Dragon']),
      chatMessage('b', 'assistant', ['red only']),
      chatMessage('c', 'user', ['dragon only']),
    ]);
    expect(searchMessages(target, ['dragon', 'red']).hits.map((hit) => hit.messageId)).toEqual([
      'a',
    ]);
  });

  it('選んでいない候補は探さない', () => {
    const target = chat([chatMessage('a', 'assistant', ['first', 'second'], 1)]);
    expect(searchMessages(target, ['first']).count).toBe(0);
    expect(searchMessages(target, ['second']).count).toBe(1);
  });

  it('画面に出す文（置き換えた後）で探す', () => {
    const target = chat([chatMessage('a', 'user', ['hello {{user}}'])], {
      persona: { name: 'Mika', description: '' },
    });
    expect(searchMessages(target, ['mika']).count).toBe(1);
    expect(searchMessages(target, ['{{user}}']).count).toBe(0);
  });

  it('前後の文は上限の件数まで持ち、件数はすべて数える', () => {
    const many = Array.from({ length: MAX_HITS + 5 }, (_, at) =>
      chatMessage(`m${String(at)}`, 'user', ['hit']),
    );
    const found = searchMessages(chat(many), ['hit']);
    expect([found.count, found.hits.length]).toEqual([MAX_HITS + 5, MAX_HITS]);
  });
});

describe('snippetOf', () => {
  it('最初の当たりの少し前から切り、当たった語を区切る', () => {
    const parts = snippetOf(`${'x'.repeat(50)} Red\n\ncar ${'y'.repeat(200)}`, ['red', 'car']);
    expect(parts[0]?.text).toBe('…');
    expect(parts.at(-1)?.text).toBe('…');
    expect(parts.filter((part) => part.hit).map((part) => part.text)).toEqual(['Red', 'car']);
  });

  it('短い文はそのまま出す', () => {
    expect(snippetOf('a red car', ['red'])).toEqual([
      { text: 'a ', hit: false },
      { text: 'red', hit: true },
      { text: ' car', hit: false },
    ]);
  });
});
