import { describe, expect, it } from 'vitest';

import type { PromptSources } from '@/chat/macros';
import { buildChatRequest } from '@/chat/request';
import { fitsSummaryLimit, summaryContentOf, summaryInChatRequest } from '@/chat/summary-in-chat';
import type { Chat, PromptItem } from '@/chat/types';

import { chat, chatTurns, contentText } from '../helpers/llm';

const llm = { model: 'm', params: { stop: ['\n'], max_tokens: 300, temperature: 0.5 } };
const sources: PromptSources = {
  userName: 'U',
  charName: 'A',
  markerText: () => '',
  systemPrompt: 'SYSTEM',
};
const tool = {
  type: 'function',
  function: { name: 't', description: '', parameters: { type: 'object', properties: {} } },
} as const;

const item = (id: string, part: Partial<PromptItem>): PromptItem => ({
  id,
  name: id,
  role: 'system',
  content: id,
  marker: null,
  enabled: true,
  position: { kind: 'relative' },
  ...part,
});

function composed(items?: readonly PromptItem[]): Chat {
  const base = chat(chatTurns(10));
  const all = items ?? [
    item('BEFORE', {}),
    item('history', { content: '', marker: 'chatHistory' }),
    item('input', { content: '', marker: 'currentInput' }),
    item('AFTER', {}),
    item('DEPTH', { position: { kind: 'depth', depth: 5, order: 100 } }),
  ];
  return {
    ...base,
    prompt: { ...base.prompt, items: all, prefill: { content: 'PRE', enabled: true } },
  };
}

const requestFor = (value: Chat, to: number) =>
  summaryInChatRequest({ chat: value, to }, llm, sources, { tools: [tool] });

describe('会話の末尾に指示を足す要約', () => {
  it('縮める範囲までは、ふだんの送信と同じ messages とツールになる', () => {
    const value = composed();
    const receiving = { ...chatTurns(12)[11]!, id: 'r' };
    const usual = buildChatRequest(
      { ...value, messages: [...value.messages, receiving] },
      llm,
      sources,
      {
        tools: [tool],
      },
    );
    const request = requestFor(value, 4)!;
    expect(request.messages.slice(0, -1)).toEqual(usual.messages.slice(0, 6));
    expect(request.tools).toEqual(usual.tools);
    expect(request.tool_choice).toBe('none');
    expect(request).not.toHaveProperty('stop');
    expect(request.max_tokens).not.toBe(300);
  });

  it('最後が user なら同じメッセージに指示をつなぎ、履歴より後ろの項目を入れない', () => {
    const request = requestFor(composed(), 5)!;
    const last = request.messages.at(-1)!;
    expect(last.role).toBe('user');
    expect(contentText(last)).toContain('m4 ');
    expect(contentText(last)).toContain('Output only the summary');
    expect(request.messages.at(-2)?.role).toBe('assistant');
    expect(JSON.stringify(request.messages)).not.toMatch(/AFTER|DEPTH|PRE|m5 /);
  });

  it('会話履歴を送らない構成と、前の要約を切った構成では使わない', () => {
    expect(requestFor(composed([item('BEFORE', {})]), 4)).toBeNull();
    const value = composed();
    const summarized = { ...value, summary: { content: 'S', upTo: 'm1' } };
    expect(JSON.stringify(requestFor(summarized, 4)?.messages)).toContain('[Summary: S]');
    const off = { ...summarized, prompt: { ...summarized.prompt, off: ['summary'] as const } };
    expect(requestFor(off, 4)).toBeNull();
  });

  it('送る要約の形を真似て包んだ返事は、包みを外す', () => {
    expect(summaryContentOf(' [Summary: A [1] b.\nC] ')).toBe('A [1] b.\nC');
    expect(summaryContentOf('A [Summary: b]')).toBe('A [Summary: b]');
    expect(summaryContentOf('[Summary: ]')).toBe('');
  });

  it('ツールの定義も数えて、上限に収まるかを決める', () => {
    const request = requestFor(composed(), 4)!;
    expect(fitsSummaryLimit(request, { limit: null, ratio: 1 })).toBe(true);
    expect(fitsSummaryLimit(request, { limit: 100_000, ratio: 1 })).toBe(true);
    expect(fitsSummaryLimit(request, { limit: 100, ratio: 1 })).toBe(false);
  });
});
