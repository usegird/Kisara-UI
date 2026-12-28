import { describe, expect, it } from 'vitest';

import { assembleParts } from '@/chat/assemble';
import {
  CHOICE_TOOL_NAME,
  choiceToolOf,
  parseOffered,
  takeChoiceCalls,
  withOffered,
} from '@/chat/choice-tool';
import { offeredChoicesOf, TEMPLATE_CHOICES } from '@/chat/choices';
import { NO_SOURCES } from '@/chat/macros';
import type { Candidate, ChatMessage } from '@/chat/types';

import { chat, chatMessage } from '../helpers/llm';

const OPTIONS = JSON.stringify({ question: 'Where?', options: ['Left door', 'Right door'] });

function called(args: string): ChatMessage {
  const candidate: Candidate = {
    content: 'You stand in a hall.',
    reasoning: '',
    end: { kind: 'done', reason: 'tool_calls' },
    toolCalls: [{ id: 'c1', name: CHOICE_TOOL_NAME, arguments: args, state: { kind: 'waiting' } }],
  };
  return { id: 'a1', role: 'assistant', candidates: [candidate], selected: 0 };
}

describe('ツールと受け取り', () => {
  it('定義は選択肢の数を 2〜6 に縛り、結果を返さない旨を書く', () => {
    const definition = choiceToolOf();
    expect(definition.function.name).toBe('offer_choices');
    expect(JSON.stringify(definition)).toContain('"maxItems":6');
    expect(definition.function.description).toContain('returns nothing');
  });

  it('呼び出しを候補から外して offered に移す。読めなければ移さず外すだけ', () => {
    const taken = takeChoiceCalls(chat([chatMessage('u1', 'user', ['go']), called(OPTIONS)]));
    const candidate = taken.messages.at(-1)?.candidates[0];
    expect(candidate?.toolCalls).toBeUndefined();
    expect(candidate?.offered).toEqual({
      question: 'Where?',
      options: ['Left door', 'Right door'],
    });
    const broken = takeChoiceCalls(chat([called('{"options":["only one"]}')]));
    expect(broken.messages.at(-1)?.candidates[0]?.offered).toBeUndefined();
    expect(broken.messages.at(-1)?.candidates[0]?.toolCalls).toBeUndefined();
  });

  it('保存値は空の選択肢を捨て、上限を超えた分を切る', () => {
    const many = { options: ['a', ' ', 'b', 'c', 'd', 'e', 'f', 'g'] };
    expect(parseOffered(many)?.options).toEqual(['a', 'b', 'c', 'd', 'e', 'f']);
    expect(parseOffered({ options: ['a'] })).toBeNull();
  });
});

describe('履歴への書き起こし', () => {
  it('示した選択肢は本文の後ろに番号付きで書き起こして送り、呼び出しは送らない', () => {
    const offered = { question: 'Where?', options: ['Left door', 'Right door'] };
    expect(withOffered('Text.', offered)).toBe('Text.\n\nWhere?\n1. Left door\n2. Right door');
    const answered: ChatMessage = {
      ...chatMessage('a1', 'assistant', ['You stand in a hall.']),
      candidates: [
        {
          content: 'You stand in a hall.',
          reasoning: '',
          end: { kind: 'done', reason: null },
          offered,
        },
      ],
    };
    const sent = chat([
      answered,
      chatMessage('u2', 'user', ['1']),
      chatMessage('a2', 'assistant', ['']),
    ]);
    const parts = assembleParts(sent, sent.prompt, NO_SOURCES);
    const reply = parts.find((part) => part.role === 'assistant' && part.content.includes('hall'));
    expect(reply?.content).toContain('1. Left door');
    expect(parts.some((part) => part.role === 'tool')).toBe(false);
  });
});

describe('LLM の選択肢', () => {
  it('木に入れず、「番号. 選択肢」で別に作る', () => {
    const offered = { options: ['Left door', 'Right door'] };
    expect(TEMPLATE_CHOICES.map((choice) => choice.icon)).not.toContain('reply');
    const choices = offeredChoicesOf(offered);
    expect(choices.map((choice) => [choice.icon, choice.label])).toEqual([
      ['reply', '1. Left door'],
      ['reply', '2. Right door'],
    ]);
    expect(choices[0]?.action).toEqual({ kind: 'reply', text: '1. Left door' });
  });
});
