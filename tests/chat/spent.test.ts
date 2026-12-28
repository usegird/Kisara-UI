import { describe, expect, it } from 'vitest';

import { parseCandidate } from '@/chat/candidate-parse';
import { writeReply } from '@/chat/edit';
import { resumeLast } from '@/chat/edit-calls';
import { continueCandidate, totalOf } from '@/chat/spent';
import { resumeRounds } from '@/chat/tool-rounds';
import type { Candidate, Chat, ToolCallRecord } from '@/chat/types';
import { buildCandidateFigures } from '@/components/llm/message/response-figures';

import { chat, chatMessage } from '../helpers/llm';

const CALL: ToolCallRecord = {
  id: 'call_1',
  name: 'draw',
  arguments: '{}',
  state: { kind: 'waiting' },
};

const answer = (patch: Partial<Candidate>): Candidate => ({
  content: '',
  reasoning: '',
  end: { kind: 'streaming' },
  ...patch,
});

function threeAnswers(): Candidate {
  const first = answer({
    usage: { prompt: 1000, completion: 10, cacheRead: 800 },
    timing: { firstMs: 1, receivingMs: 1000, referenceUsd: 0.1 },
    billing: { cost: 0.1 },
  });
  const second = {
    ...continueCandidate(first, ''),
    usage: { prompt: 2000, completion: 20 },
    timing: { receivingMs: 1000, referenceUsd: 0.2 },
    billing: { cost: 0.2 },
  };
  return {
    ...continueCandidate(second, ''),
    usage: { prompt: 3000, completion: 30, cacheRead: 100 },
    timing: { receivingMs: 1000, referenceUsd: 0.3 },
    billing: { cost: 0.3 },
  };
}

describe('発言 1 つの合計', () => {
  it('途中の応答のトークン・キャッシュ・時間・費用を足す', () => {
    const total = totalOf(threeAnswers());
    expect(total.count).toBe(3);
    expect(total.usage).toEqual({ prompt: 6000, completion: 60, cacheRead: 900 });
    expect(total.timing?.receivingMs).toBe(3000);
    expect(total.billing?.cost).toBeCloseTo(0.6);
  });

  it('続きの数が届く前や失敗したときは、前までの合計のままで、二重に数えない', () => {
    const waiting = continueCandidate(threeAnswers(), '');
    expect(waiting.usage).toBeUndefined();
    expect(totalOf(waiting, { receivingMs: 500 })).toMatchObject({
      count: 3,
      usage: { prompt: 6000, completion: 60 },
      timing: { receivingMs: 3000 },
    });
    expect(continueCandidate(waiting, '')).toEqual(waiting);
    expect(waiting.spent?.lastPrompt).toBe(3000);
  });

  it.each<[string, Partial<Candidate>, (from: Chat) => Chat | null]>([
    ['本文を書かせる', { toolCalls: [CALL] }, writeReply],
    [
      '読み取りの続き',
      {},
      (from) =>
        resumeLast(
          from,
          () => false,
          () => ({}),
        ),
    ],
    ['ツールの往復', { rounds: [{ contentTo: 0, calls: [] }] }, resumeRounds],
  ])('%s: 持ち越しと空にするのが同時で、合計がずれない', (_name, patch, resume) => {
    const settled = answer({ ...threeAnswers(), ...patch, end: { kind: 'done', reason: null } });
    const message = { ...chatMessage('a1', 'assistant', ['']), candidates: [settled] };
    const next = resume(chat([message]))?.messages[0]?.candidates[0];
    expect(next?.end.kind).toBe('streaming');
    expect(next?.usage).toBeUndefined();
    expect(next === undefined ? null : totalOf(next)).toEqual(totalOf(settled));
  });

  it('画面には応答の数と合計を出し、1 回だけの応答では数を出さない', () => {
    const [line] = buildCandidateFigures(threeAnswers(), undefined, false);
    expect(line?.[0]).toMatchObject({ key: 'responses', value: '3 回の合計' });
    expect(line?.[1]?.value).toBe('入力 6,000 / 出力 60');
    expect(line?.find((figure) => figure.key === 'speed')?.value).toBe('20 トークン/秒');
    const single = answer({ usage: { prompt: 5, completion: 1 } });
    expect(buildCandidateFigures(single, undefined, false)[0]?.[0]?.key).toBe('tokens');
  });

  it('保存した形から読み戻せる。数でない件数なら持たない', () => {
    const { spent } = continueCandidate(threeAnswers(), '');
    const read = parseCandidate(JSON.parse(JSON.stringify(answer({ spent }))));
    expect(read?.spent).toMatchObject({ count: 3, lastPrompt: 3000 });
    expect(totalOf(read ?? answer({})).usage?.prompt).toBe(6000);
    expect(parseCandidate({ ...answer({}), spent: { count: 'x' } })?.spent).toBeUndefined();
  });
});
