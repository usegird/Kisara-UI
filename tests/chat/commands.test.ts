import { describe, expect, it } from 'vitest';

import { assembleParts, mergeParts } from '@/chat/assemble';
import {
  commandPrefixOf,
  parseChatCommand,
  parseCommandNotes,
  purgeChat,
  purgeThenSend,
  tabCompletionOf,
  unknownCommandOf,
  unpurgeChat,
} from '@/chat/commands';
import { NO_SOURCES } from '@/chat/macros';
import type { Chat } from '@/chat/types';

import { chat, chatMessage, contentText } from '../helpers/llm';

const sentTexts = (value: Chat): string[] =>
  mergeParts(assembleParts(value, value.prompt, NO_SOURCES)).map(contentText);

describe('コマンドの読み方', () => {
  it('コマンドだけを打ったときだけ読み、ほかはふつうに送る', () => {
    expect(parseChatCommand(' /purge ')?.command).toBe('purge');
    expect(parseChatCommand('/compact')).toEqual({ command: 'compact', argument: '' });
    expect(parseChatCommand('/clear')?.command).toBe('clear');
    expect(parseChatCommand('/clear now')).toBeNull();
    expect(parseChatCommand('/other')).toBeNull();
    expect(parseChatCommand('hello')).toBeNull();
  });

  it('要約の仕方は /compact の後ろにだけ書け、先頭の / の間だけ候補の頭を読む', () => {
    expect(parseChatCommand('/compact 人物ごとに箇条書きで')).toEqual({
      command: 'compact',
      argument: '人物ごとに箇条書きで',
    });
    expect(parseChatCommand('/remember 猫を飼っている')).toEqual({
      command: 'remember',
      argument: '猫を飼っている',
    });
    expect(commandPrefixOf('/co')).toBe('co');
    expect(commandPrefixOf('/')).toBe('');
    expect(commandPrefixOf('/compact x')).toBeNull();
    expect(commandPrefixOf(' /co')).toBeNull();
  });
});

describe('/purge の後ろの文と Tab', () => {
  it('/purge の後ろ（改行の後も）の文は、印の後に送る発言として読む', () => {
    expect(parseChatCommand(purgeThenSend('Hello'))).toEqual({
      command: 'purge',
      argument: 'Hello',
    });
    expect(parseChatCommand('/purge now')).toEqual({ command: 'purge', argument: 'now' });
  });

  it('Tab は候補を先に補い、空の入力欄でだけ始める案を入れる', () => {
    const proposal = purgeThenSend('Hi');
    expect(tabCompletionOf('/co', proposal)).toBe('/compact ');
    expect(tabCompletionOf('', proposal)).toBe('/purge\nHi');
    expect(tabCompletionOf('typed', proposal)).toBeNull();
    expect(tabCompletionOf('', null)).toBeNull();
  });
});

describe('/purge', () => {
  const base = chat([
    chatMessage('u1', 'user', ['old question']),
    chatMessage('a1', 'assistant', ['old answer']),
  ]);

  it('最後の発言を印にし、それまでの発言と要約を以降送らない。発言は残す', () => {
    const purged = purgeChat({ ...base, summary: { content: 'S', upTo: 'u1' } });
    expect(purged?.purgedUpTo).toBe('a1');
    if (purged === null) throw new Error('not purged');
    const next = {
      ...purged,
      messages: [
        ...purged.messages,
        chatMessage('u2', 'user', ['new question']),
        chatMessage('a2', 'assistant', ['']),
      ],
    };
    expect(next.messages).toHaveLength(4);
    const sent = sentTexts(next).join('\n');
    expect(sent).toContain('new question');
    expect(sent).not.toContain('old');
    expect(sent).not.toContain('[Summary:');
  });

  it('印を付けると、要約の欄に残っていた要約を消す', () => {
    expect(purgeChat({ ...base, summary: { content: 'S', upTo: 'u1' } })?.summary).toBeUndefined();
  });

  it('取り消すと、またすべて送る。発言が無ければ印を付けない', () => {
    const purged = purgeChat(base);
    const back = purged === null ? null : unpurgeChat(purged);
    expect(back?.purgedUpTo).toBeUndefined();
    expect(purgeChat(chat([]))).toBeNull();
    expect(unpurgeChat(base)).toBeNull();
  });
});

describe('結果の行の読み戻し', () => {
  it('読める行だけを読み、1 件も無ければ持たない', () => {
    const raw = [
      { kind: 'compacted', afterId: 'a1', from: 120, to: 30 },
      { kind: 'compacted', afterId: 'a1', from: 'x', to: 30 },
      { kind: 'cleared', afterId: 'a1' },
      { kind: 'other' },
    ];
    expect(parseCommandNotes(raw).commandNotes).toEqual([
      { kind: 'compacted', afterId: 'a1', from: 120, to: 30 },
      { kind: 'cleared', afterId: null },
    ]);
    expect(parseCommandNotes([{ kind: 'other' }])).toEqual({});
    expect(parseCommandNotes('x')).toEqual({});
  });
});

describe('全角のコマンド', () => {
  it('日本語入力のまま打った全角の名前も読み、後ろの文は打ったまま渡す', () => {
    expect(parseChatCommand('／ｃｏｍｐａｃｔ')).toEqual({ command: 'compact', argument: '' });
    expect(parseChatCommand('／ｃｏｍｐａｃｔ　人物ごとに')).toEqual({
      command: 'compact',
      argument: '人物ごとに',
    });
    expect(parseChatCommand('／Purge')?.command).toBe('purge');
    expect(commandPrefixOf('／ｃｏ')).toBe('co');
  });
});

describe('存在しないコマンド', () => {
  it('/ と文字だけの語で始まり、名前に当たらないものだけを存在しないコマンドとする', () => {
    expect(unknownCommandOf('/comapct')).toBe('comapct');
    expect(unknownCommandOf('／ｃｏｍａｐｃｔ　x')).toBe('comapct');
    expect(unknownCommandOf('/')).toBe('');
    expect(unknownCommandOf('/compact')).toBeNull();
    expect(unknownCommandOf('/clear now')).toBeNull();
    expect(unknownCommandOf('/usr/bin を見て')).toBeNull();
    expect(unknownCommandOf('hello /x')).toBeNull();
  });
});
