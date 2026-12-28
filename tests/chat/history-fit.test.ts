import { describe, expect, it } from 'vitest';

import { assembleParts, mergeParts } from '@/chat/assemble';
import { parseChat } from '@/chat/file';
import { summarizedCount } from '@/chat/history-start';
import { NO_SOURCES } from '@/chat/macros';
import { buildSummaryRequest, SUMMARY_MAX_TOKENS, summaryInputLimitOf } from '@/chat/request';
import { fitSummaryRange, SUMMARY_KEEP, summaryMessages, summaryRange } from '@/chat/summary';
import {
  calibration,
  calibrationOf,
  estimateChat,
  estimateMessages,
  fitDrop,
  IMAGE_TOKENS,
  inputLimitOf,
  isNearInputLimit,
  planSend,
  predictTokens,
} from '@/chat/tokens';
import type { Chat, ChatMessage } from '@/chat/types';
import { parseContextOverflow } from '@/llm/schema';

import { chat, chatMessage, chatTurns, contentText, outlineBook } from '../helpers/llm';

function sending(base: Chat): Chat {
  const receiving: ChatMessage = {
    id: 'r',
    role: 'assistant',
    candidates: [{ content: '', reasoning: '', end: { kind: 'streaming' } }],
    selected: 0,
  };
  return { ...base, messages: [...base.messages, receiving] };
}

const sent = (shape: Chat, drop = 0): string =>
  mergeParts(assembleParts(shape, shape.prompt, undefined, drop))
    .map(contentText)
    .join('|');

describe('文脈の上限の断り', () => {
  it('llama.cpp の n_ctx と n_prompt_tokens を読む', () => {
    const raw = {
      error: {
        code: 400,
        message: 'the request exceeds the available context size, try increasing it',
        type: 'exceed_context_size_error',
        n_prompt_tokens: 5120,
        n_ctx: 4096,
      },
    };
    expect(parseContextOverflow(raw)).toEqual({ context: 4096, prompt: 5120 });
  });

  it('OpenAI 互換の文から上限と送った数を読む（生成する分は引く）', () => {
    const openai = {
      error: {
        message:
          "This model's maximum context length is 8,192 tokens. However, your messages " +
          'resulted in 9,000 tokens. Please reduce the length of the messages.',
      },
    };
    expect(parseContextOverflow(openai)).toEqual({ context: 8192, prompt: 9000 });
    const vllm = {
      message:
        "This model's maximum context length is 4096 tokens. However, you requested 5000 tokens " +
        '(4000 in the messages, 1000 in the completion).',
    };
    expect(parseContextOverflow(vllm)).toEqual({ context: 4096, prompt: 4000 });
    const router = {
      error: {
        message:
          "This endpoint's maximum context length is 32768 tokens. However, you requested about " +
          '40000 tokens (39000 of text input, 1000 in the output).',
      },
    };
    expect(parseContextOverflow(router)).toEqual({ context: 32768, prompt: 39000 });
  });

  it('「N tokens > M maximum」の文から読む（FreeToken の実際の断り）', () => {
    const raw = {
      error: {
        message:
          'prompt is too long: 9013 tokens > 8211 maximum (prompt + generation); shorten the ' +
          'prompt or increase the KV cache budget',
        code: 'context_length_exceeded',
      },
    };
    expect(parseContextOverflow(raw)).toEqual({ context: 8211, prompt: 9013 });
  });

  it('上限の読めない断りは undefined', () => {
    expect(parseContextOverflow({ error: { message: 'model not found' } })).toBeUndefined();
    expect(parseContextOverflow('oops')).toBeUndefined();
  });
});

describe('古い履歴を外す', () => {
  it('要約していない発言を古い方から外し、最後の 1 件は外さない', () => {
    const shape = sending(chat(chatTurns(4)));
    expect(sent(shape, 2)).not.toContain('m0 ');
    expect(sent(shape, 2)).not.toContain('m1 ');
    expect(sent(shape, 2)).toContain('m2 ');
    expect(sent(shape, 99)).toBe(sent(shape, 3));
    expect(sent(shape, 3)).toContain('m3 ');
  });

  it('上限に収まる最小の件数を探し、上限が分からなければ外さない', () => {
    const shape = sending(chat(chatTurns(10)));
    const tools = 0;
    expect(
      fitDrop(
        { chat: shape, composition: shape.prompt, sources: NO_SOURCES },
        { limit: null, tools },
      ),
    ).toBe(0);
    const whole = planSend(
      { chat: shape, composition: shape.prompt, sources: NO_SOURCES },
      { limit: null, tools },
    ).estimate;
    const drop = fitDrop(
      { chat: shape, composition: shape.prompt, sources: NO_SOURCES },
      { limit: whole * 0.6, tools },
    );
    expect(drop).toBeGreaterThan(0);
    const fitted = planSend(
      { chat: shape, composition: shape.prompt, sources: NO_SOURCES },
      { limit: whole * 0.6, tools },
    );
    expect(fitted.drop).toBe(drop);
    expect(fitted.estimate).toBeLessThanOrEqual(whole * 0.6);
    const withTools = fitDrop(
      { chat: shape, composition: shape.prompt, sources: NO_SOURCES },
      { limit: whole * 0.6, tools: 50 },
    );
    expect(withTools).toBeGreaterThan(drop);
  });

  it('見積もりは外した後の形で数え、件数を返す', () => {
    const base = chat(chatTurns(10));
    const whole = estimateChat(base, base.prompt);
    expect(whole).toMatchObject({ drop: 0, kept: 10, summarized: 0 });
    const fitted = estimateChat(base, base.prompt, undefined, {
      limit: Math.floor(whole.total / 2),
      tools: 0,
    });
    expect(fitted.drop).toBeGreaterThan(0);
    expect(fitted.kept).toBe(10 - fitted.drop);
    expect(fitted.total).toBeLessThanOrEqual(whole.total / 2);
  });
});

describe('補正の比', () => {
  it('送ったときの見積もりで割り、断られた候補は送った数を使う', () => {
    const answered: ChatMessage = {
      ...chatMessage('a1', 'assistant', ['ok']),
      candidates: [
        {
          content: 'ok',
          reasoning: '',
          end: { kind: 'done', reason: null },
          usage: { prompt: 200, completion: 1 },
          sentEstimate: 100,
        },
      ],
    };
    const base = chat([...chatTurns(1), answered]);
    expect(calibration(base, base.prompt, NO_SOURCES).ratio).toBe(2);

    const refused: ChatMessage = {
      ...chatMessage('a1', 'assistant', ['']),
      candidates: [
        {
          content: '',
          reasoning: '',
          end: {
            kind: 'failed',
            failure: { kind: 'rejected', overflow: { context: 100, prompt: 150 } },
          },
          sentEstimate: 100,
        },
      ],
    };
    const failed = chat([...chatTurns(1), refused]);
    expect(calibration(failed, failed.prompt, NO_SOURCES)).toEqual({
      ratio: 1.5,
      actual: 150,
      estimated: 100,
    });
  });
});

describe('前回の実際の数を土台にした予想', () => {
  const known = calibrationOf(200, 100);

  it('増えた分は見積もりのまま足し、減れば同じ割合で縮める', () => {
    expect(predictTokens(100, known)).toBe(200);
    expect(predictTokens(130, known)).toBe(230);
    expect(predictTokens(50, known)).toBe(100);
    expect(predictTokens(130, { ratio: 1, actual: null, estimated: 0 })).toBe(130);
    expect(predictTokens(99, calibrationOf(10, 100))).toBeCloseTo(9.9);
  });

  it('外す件数は、予想が上限に収まる最小の件数', () => {
    const shape = sending(chat(chatTurns(10)));
    const send = { chat: shape, composition: shape.prompt, sources: NO_SOURCES };
    const { estimate } = planSend(send, { limit: null, tools: 0 });
    for (const base of [
      calibrationOf(estimate * 1.5, estimate),
      calibrationOf(900, estimate / 2),
    ]) {
      const limit = predictTokens(estimate, base) * 0.8;
      const budget = { limit, tools: 0 };
      const plan = planSend(send, budget, base);
      expect(plan.drop).toBeGreaterThan(0);
      expect(predictTokens(plan.estimate, base)).toBeLessThanOrEqual(limit);
      expect(fitDrop(send, { ...budget, limit: predictTokens(estimate, base) + 1 }, base)).toBe(0);
    }
  });
});

describe('要約', () => {
  it('縮めた発言の代わりに、要約を履歴の先頭に system で置く', () => {
    const base = chat(chatTurns(6), { summary: { content: 'They met.', upTo: 'm2' } });
    const shape = sending(base);
    expect(summarizedCount(shape)).toBe(3);
    const messages = mergeParts(assembleParts(shape, shape.prompt));
    expect(messages[0]).toEqual({ role: 'system', content: '[Summary: They met.]' });
    expect(messages.map(contentText).join('|')).not.toContain('m2 ');
    expect(messages.map(contentText).join('|')).toContain('m3 ');
    expect(sent(shape, 1)).not.toContain('m3 ');
    expect(sent(shape, 1)).toContain('[Summary: They met.]');
  });

  it('本文の空の要約・指す発言の無い要約は使わない', () => {
    const empty = sending(chat(chatTurns(6), { summary: { content: ' ', upTo: 'm2' } }));
    expect(summarizedCount(empty)).toBe(0);
    expect(sent(empty)).toContain('m0 ');
    const lost = sending(chat(chatTurns(6), { summary: { content: 'x', upTo: 'gone' } }));
    expect(summarizedCount(lost)).toBe(0);
  });

  it('新しい 4 件を残して、要約した後ろから縮める', () => {
    expect(summaryRange(chat(chatTurns(SUMMARY_KEEP)))).toBeNull();
    expect(summaryRange(chat(chatTurns(10)))).toEqual({ from: 0, to: 10 - SUMMARY_KEEP });
    const summarized = chat(chatTurns(10), { summary: { content: 'S', upTo: 'm3' } });
    expect(summaryRange(summarized)).toEqual({ from: 4, to: 6 });
  });

  it('前の要約と縮める発言を「名前: 本文」で渡し、停止の文字列は付けない', () => {
    const base = chat(chatTurns(10), { summary: { content: 'Earlier.', upTo: 'm3' } });
    const sources = { userName: 'Noa', charName: 'Aria', markerText: () => '' };
    const messages = summaryMessages(base, sources, { from: 4, to: 6 });
    expect(messages).toHaveLength(1);
    const sent = contentText(messages[0]!);
    expect(messages[0]?.role).toBe('user');
    expect(sent).toContain('<previous_summary>\nEarlier.\n</previous_summary>');
    expect(sent).toContain('Noa: m4 ');
    expect(sent).toContain('Aria: m5 ');
    expect(sent).not.toContain('m6 ');
    expect(sent.indexOf('You summarize')).toBeGreaterThan(sent.indexOf('</conversation>'));
    const params = { stop: ['\n'], max_tokens: 300 };
    const request = buildSummaryRequest(messages, { model: 'm', params });
    expect(request).not.toHaveProperty('stop');
    const restore = { id: 'r', name: 'Cat', value: 'Aria', restore: true as const };
    const renamed = summaryMessages(base, { ...sources, variables: [restore] }, { from: 4, to: 6 });
    expect(renamed[0]?.content).toContain('Cat: m5 ');
    expect(request.max_tokens).toBe(SUMMARY_MAX_TOKENS);
    expect(request).not.toHaveProperty('tools');
  });

  it('要約の仕方の頼みは、決まりの後ろに添える（無ければ添えない）', () => {
    const base = chat(chatTurns(10));
    const sources = { userName: 'U', charName: 'A', markerText: () => '' };
    const plain = summaryMessages(base, sources, { from: 0, to: 4 });
    const asked = summaryMessages(base, sources, { from: 0, to: 4 }, '人物ごとに箇条書きで');
    const sentOf = (messages: typeof plain): string =>
      typeof messages[0]?.content === 'string' ? messages[0].content : '';
    expect(sentOf(plain)).not.toContain('The user asked');
    expect(sentOf(asked)).toContain('The user asked for this way of summarizing');
    expect(sentOf(asked).endsWith('人物ごとに箇条書きで')).toBe(true);
  });

  it('上限に収まる分だけ古い方から縮める（少なくとも 1 件）', () => {
    const base = chat(chatTurns(20, 200));
    const sources = { userName: 'U', charName: 'A', markerText: () => '' };
    const range = summaryRange(base)!;
    expect(fitSummaryRange(base, sources, range, { limit: null, ratio: 1 })).toEqual(range);
    const fitted = fitSummaryRange(base, sources, range, { limit: 300, ratio: 1 });
    expect(fitted.from).toBe(0);
    expect(fitted.to).toBeGreaterThan(0);
    expect(fitted.to).toBeLessThan(range.to);
    expect(fitSummaryRange(base, sources, range, { limit: 1, ratio: 1 })).toEqual({
      from: 0,
      to: 1,
    });
  });
});

describe('読み戻し', () => {
  it('要約・送ったときの見積もり・外した件数・断りの上限を残す', () => {
    const raw = {
      messages: [
        {
          id: 'a',
          role: 'assistant',
          selected: 0,
          candidates: [
            {
              content: '',
              end: {
                kind: 'failed',
                failure: { kind: 'rejected', overflow: { context: 4096, prompt: 5000 } },
              },
              sentEstimate: 120,
              trimmed: 3,
            },
          ],
        },
      ],
      summary: { content: 'S', upTo: 'a' },
    };
    const read = parseChat(raw);
    expect(read?.summary).toEqual({ content: 'S', upTo: 'a' });
    expect(read?.messages[0]?.candidates[0]).toMatchObject({
      sentEstimate: 120,
      trimmed: 3,
      end: { failure: { overflow: { context: 4096, prompt: 5000 } } },
    });
  });
});

describe('画像の見積もり', () => {
  it('画像 1 枚を決めた数で数え、履歴にも全体にも入れる', () => {
    const png = 'data:image/png;base64,iVBORw0KGgo=';
    const plain = chat([chatMessage('u1', 'user', ['hi'])]);
    const withImage = chat([chatMessage('u1', 'user', ['hi'], 0, [png, png])]);
    const a = estimateChat(plain, plain.prompt);
    const b = estimateChat(withImage, withImage.prompt);
    expect(b.history - a.history).toBe(2 * IMAGE_TOKENS);
    expect(b.total - a.total).toBe(2 * IMAGE_TOKENS);
  });
});

describe('返答の分と、上限に近い知らせ', () => {
  it('max_tokens が無ければ文脈長の 4 分の 1（4096 まで）を返答の分として引く', () => {
    expect(inputLimitOf(8000, undefined)).toBe(6000);
    expect(inputLimitOf(131072, undefined)).toBe(131072 - 4096);
    expect(inputLimitOf(8000, 1000)).toBe(7000);
    expect(inputLimitOf(null, undefined)).toBeNull();
  });

  it('使った数（送った分と返答の分）が上限の 8 割以上なら近い。数が無ければ送るときの見積もりで見る', () => {
    const done = { content: 'x', reasoning: '', end: { kind: 'done', reason: null } } as const;
    const used = (prompt: number, completion: number) => ({
      ...done,
      usage: { prompt, completion },
    });
    expect(isNearInputLimit(used(4000, 800), 6000)).toBe(true);
    expect(isNearInputLimit(used(4000, 700), 6000)).toBe(false);
    expect(isNearInputLimit({ ...done, sentEstimate: 5000 }, 6000)).toBe(true);
    expect(isNearInputLimit(done, 6000)).toBe(false);
    expect(isNearInputLimit(used(9000, 0), null)).toBe(false);
  });
});

describe('/purge の後の要約', () => {
  const base = (): Chat => ({
    ...chat(chatTurns(12)),
    purgedUpTo: 'm3',
    summary: { content: 'OLD SUMMARY', upTo: 'm1' },
    lorebooks: [outlineBook(['Opening'])],
  });

  it('縮めるのは /purge の後ろの発言だけで、前の発言・前の要約・アウトラインを渡さない', () => {
    const value = base();
    const range = summaryRange(value);
    expect(range).toEqual({ from: 4, to: 8 });
    if (range === null) throw new Error('no range');
    const sent = summaryMessages(value, NO_SOURCES, range).map(contentText).join('\n');
    expect(sent).toContain('m4 ');
    expect(sent).not.toContain('m3 ');
    expect(sent).not.toContain('m0 ');
    expect(sent).not.toContain('OLD SUMMARY');
    expect(sent).not.toContain('Opening body');
  });

  it('/purge の直後は縮める発言が無い', () => {
    expect(summaryRange({ ...base(), purgedUpTo: 'm11' })).toBeNull();
  });
});

describe('要約の要求に使える上限', () => {
  it('会話の max_tokens でなく要約の返答の分を引き、短い文脈では半分までにする', () => {
    expect(summaryInputLimitOf(8000)).toBe(8000 - SUMMARY_MAX_TOKENS);
    expect(summaryInputLimitOf(2000)).toBe(1000);
    expect(summaryInputLimitOf(null)).toBeNull();
  });

  it('要約の指示と、利用者が書いた要約の仕方の分だけ、渡す発言を減らす', () => {
    const shape = chat(chatTurns(40, 400));
    const range = summaryRange(shape) ?? { from: 0, to: 0 };
    const request = 'x'.repeat(1200);
    const rangeOf = (asked?: string) =>
      fitSummaryRange(shape, NO_SOURCES, range, { limit: 2000, ratio: 1, request: asked });
    const fitted = rangeOf(request);
    expect(fitted.to).toBeLessThan(rangeOf().to);
    const sentNow = summaryMessages(shape, NO_SOURCES, fitted, request);
    expect(estimateMessages(sentNow)).toBeLessThanOrEqual(2000);
  });
});
