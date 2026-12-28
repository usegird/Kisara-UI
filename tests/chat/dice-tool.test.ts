import { describe, expect, it } from 'vitest';

import {
  diceBodyPartsOf,
  MAX_DICE_ROLLS,
  pendingRollIds,
  rollPendingDice,
  withDecidedFaces,
} from '@/chat/dice-roll';
import {
  diceResultText,
  diceToolOf,
  parseDiceRoll,
  ROLL_DICE_TOOL,
  rollDice,
} from '@/chat/dice-tool';
import { selectedCandidate } from '@/chat/edit';
import { editCallResultText, settleReading, takeEditCalls } from '@/chat/edit-calls';
import type { Candidate, Chat, EditCallRecord } from '@/chat/types';

import { applyEvents, chat, chatMessage } from '../helpers/llm';

const ROLL = JSON.stringify({ count: 2, sides: 6, purpose: 'Climb' });

function answered(patch: Partial<Candidate>): Chat {
  const candidate: Candidate = {
    content: 'You reach the wall.',
    reasoning: '',
    end: { kind: 'done', reason: 'tool_calls' },
    ...patch,
  };
  const reply = { id: 'a1', role: 'assistant' as const, candidates: [candidate], selected: 0 };
  return chat([chatMessage('u1', 'user', ['climb']), reply]);
}

const rollCall = (id: string, patch: Partial<EditCallRecord> = {}): EditCallRecord => ({
  id,
  name: ROLL_DICE_TOOL,
  arguments: ROLL,
  state: 'pending',
  ...patch,
});

const lastOf = (value: Chat): Candidate | undefined => {
  const last = value.messages.at(-1);
  return last === undefined ? undefined : selectedCandidate(last);
};

describe('サイコロの引数と振り方', () => {
  it('個数と面の数が範囲の整数なら読み、外れれば読まない', () => {
    expect(parseDiceRoll(ROLL)).toEqual({ count: 2, sides: 6, purpose: 'Climb', check: null });
    expect(parseDiceRoll('{"count":0,"sides":6}')).toBeNull();
    expect(parseDiceRoll('{"count":1,"sides":1.5}')).toBeNull();
    expect(parseDiceRoll('not json')).toBeNull();
  });

  it('乱数から 1〜面の数の目を作り、サイコロの形・出目・合計を結果の文にする', () => {
    const roll = { count: 3, sides: 6, purpose: '', check: null };
    const faces = rollDice(
      roll,
      (() => {
        const values = [0, 0.5, 0.999];
        return () => values.shift() ?? 0;
      })(),
    );
    expect(faces).toEqual([1, 4, 6]);
    expect(diceResultText(roll, faces)).toBe('Rolled 3d6: 1, 4, 6 (total 11).');
  });
});

describe('受け取り終えた応答で振る', () => {
  it('受け取ったサイコロの呼び出しを移し、振って続きを受け取る形にし、続きの後は振った目を結果に返す', () => {
    const received = takeEditCalls(
      answered({
        toolCalls: [
          { id: 'c1', name: ROLL_DICE_TOOL, arguments: ROLL, state: { kind: 'receiving' } },
        ],
      }),
    );
    const rolled = rollPendingDice(received, () => 0.5);
    expect(rolled?.resume).toBe(true);
    const resumed = rolled === null ? undefined : lastOf(rolled.chat);
    expect(resumed?.end.kind).toBe('streaming');
    expect(resumed?.editCalls?.[0]).toMatchObject({ state: 'reading', faces: [4, 4], at: 19 });
    const settled = resumed === undefined ? undefined : settleReading(resumed);
    const call = settled?.editCalls?.[0];
    expect(call?.state).toBe('approved');
    expect(call === undefined ? '' : editCallResultText(call, () => '')).toBe(
      'Rolled 2d6: 4, 4 (total 8).',
    );
  });

  it('振った数が上限に達した後は、振って結果を残すが続きは受け取らない。振るものが無ければ何もしない', () => {
    const done = Array.from({ length: MAX_DICE_ROLLS }, (_, index) =>
      rollCall(`d${String(index)}`, { state: 'approved', faces: [1, 1] }),
    );
    const rolled = rollPendingDice(answered({ editCalls: [...done, rollCall('n')] }), () => 0);
    expect(rolled?.resume).toBe(false);
    const last = rolled === null ? undefined : lastOf(rolled.chat);
    expect(last?.end.kind).toBe('done');
    expect(last?.editCalls?.at(-1)).toMatchObject({ state: 'approved', faces: [1, 1] });
    expect(rollPendingDice(answered({ editCalls: done }), () => 0)).toBeNull();
  });

  it('演出の間に待つのは、最後の発言の振る前の呼び出しだけ', () => {
    const calls = [
      rollCall('a'),
      rollCall('b', { state: 'unreadable' }),
      rollCall('c', { state: 'approved', faces: [1] }),
    ];
    expect(pendingRollIds(answered({ editCalls: calls }))).toEqual(['a']);
    const sent = answered({ editCalls: calls });
    const next = { ...sent, messages: [...sent.messages, chatMessage('u2', 'user', ['go'])] };
    expect(pendingRollIds(next)).toEqual([]);
  });
});

describe('本文をサイコロの位置で分ける', () => {
  it('呼んだ位置の順に、文とサイコロを交互に並べ、本文より後ろの位置は末尾に置く', () => {
    const calls = [rollCall('b', { at: 9 }), rollCall('a', { at: 4 }), rollCall('z', { at: 99 })];
    const parts = diceBodyPartsOf('One. Two.', calls);
    expect(parts?.map((part) => (part.kind === 'text' ? part.text : part.call.id))).toEqual([
      'One.',
      'a',
      ' Two.',
      'b',
      'z',
    ]);
  });

  it('位置を持つサイコロが無ければ分けない', () => {
    expect(diceBodyPartsOf('Text', [rollCall('a')])).toBeNull();
    expect(diceBodyPartsOf('Text', undefined)).toBeNull();
  });
});

describe('呼んだ位置', () => {
  it('呼び出しの最初の知らせが届いた時点の本文の長さにする（後ろに本文が続いても動かない）', () => {
    const reply = {
      id: 'a1',
      role: 'assistant' as const,
      selected: 0,
      candidates: [{ content: '', reasoning: '', end: { kind: 'streaming' as const } }],
    };
    const received = applyEvents(chat([chatMessage('u1', 'user', ['go']), reply]), [
      { kind: 'delta', content: 'Roll it.', reasoning: '' },
      { kind: 'tool-call', index: 0, id: 'c1', name: ROLL_DICE_TOOL, arguments: '' },
      { kind: 'delta', content: ' More text.', reasoning: '' },
      { kind: 'tool-call', index: 0, id: '', name: '', arguments: ROLL },
    ]);
    const done = received.messages.map((message) =>
      message.id === 'a1'
        ? {
            ...message,
            candidates: message.candidates.map((item) => ({
              ...item,
              end: { kind: 'done' as const, reason: 'tool_calls' },
            })),
          }
        : message,
    );
    const taken = takeEditCalls({ ...received, messages: done });
    expect(lastOf(taken)?.editCalls?.[0]?.at).toBe('Roll it.'.length);
  });
});

describe('補正と成否の判定', () => {
  it('補正・目標値・比べ方は任意の引数にし、渡すかは LLM が決める', () => {
    const parameters = diceToolOf().function.parameters as {
      required: string[];
      properties: Record<string, unknown>;
    };
    expect(parameters.required).toEqual(['count', 'sides', 'purpose']);
    expect(Object.keys(parameters.properties)).toEqual(
      expect.arrayContaining(['modifier', 'target', 'success']),
    );
    expect(parseDiceRoll(ROLL)?.check).toBeNull();
  });

  it('目標値を受けたら、合計に補正を足して比べ、成否を結果の文に続ける', () => {
    const args = (patch: object) =>
      parseDiceRoll(JSON.stringify({ count: 2, sides: 6, purpose: 'Climb', ...patch }));
    const atLeast = args({ modifier: 2, target: 10, success: 'atLeast' });
    expect(diceResultText(atLeast, [3, 5])).toBe(
      'Rolled 2d6: 3, 5 (total 8). 8 + 2 = 10, target 10 or more: success.',
    );
    const atMost = args({ modifier: -1, target: 5, success: 'atMost' });
    expect(diceResultText(atMost, [3, 5])).toBe(
      'Rolled 2d6: 3, 5 (total 8). 8 - 1 = 7, target 5 or less: failure.',
    );
    expect(args({ target: 8 })?.check).toEqual({ modifier: 0, target: 8, success: 'atLeast' });
  });
});

describe('判定を浮かび上がらせる間に出目を先に決める', () => {
  it('先に決めた出目は振る前の状態のまま残し、続きを受け取るときはその出目を使う（数えない）', () => {
    const decided = withDecidedFaces(answered({ editCalls: [rollCall('a')] }), () => 0);
    const call = decided === null ? undefined : lastOf(decided)?.editCalls?.[0];
    expect(call).toMatchObject({ state: 'pending', faces: [1, 1] });
    const rolled = decided === null ? null : rollPendingDice(decided, () => 0.99);
    expect(rolled?.resume).toBe(true);
    expect(rolled === null ? undefined : lastOf(rolled.chat)?.editCalls?.[0]?.faces).toEqual([
      1, 1,
    ]);
  });
});
