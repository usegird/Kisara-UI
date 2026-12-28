import { describe, expect, it } from 'vitest';

import { assembleParts, SUMMARY_ID, SYSTEM_PROMPT_ID } from '@/chat/assemble';
import { NO_SOURCES } from '@/chat/macros';
import { updatePromptItem } from '@/chat/prompt';
import { parseComposition } from '@/chat/prompt-parse';
import {
  isRowOn,
  isWorkflowOn,
  parseOffRows,
  parseOnWorkflows,
  toggleRow,
  toggleWorkflow,
} from '@/chat/prompt-rows';

import { chat, chatMessage, sampleComposition } from '../helpers/llm';

const messages = [
  chatMessage('u1', 'user', ['hi']),
  chatMessage('a1', 'assistant', ['hello']),
  chatMessage('u2', 'user', ['again']),
];

describe('行の入れ切り', () => {
  it('切ると off に並べ、もう一度押すと戻して off を空にする', () => {
    const off = toggleRow(sampleComposition(), 'systemPrompt');
    expect(off.off).toEqual(['systemPrompt']);
    expect(isRowOn(off, 'systemPrompt')).toBe(false);
    expect(toggleRow(off, 'systemPrompt').off).toBeUndefined();
  });

  it('読み戻しは知らない id と重なりを捨てる', () => {
    expect(parseOffRows(['web', 'nope', 'web'])).toEqual(['web']);
    expect(parseOffRows('web')).toBeUndefined();
    expect(parseComposition({ items: [], off: ['summary'] })?.off).toEqual(['summary']);
  });

  it('切ったシステムプロンプトと要約は送らない', () => {
    const summarized = {
      ...chat(messages),
      summary: { content: 'Earlier.', upTo: 'a1' },
    };
    const ids = (prompt: ReturnType<typeof sampleComposition>): (string | null)[] =>
      assembleParts(summarized, prompt, { ...NO_SOURCES, systemPrompt: 'SYS' }).map(
        (part) => part.itemId,
      );
    const base = sampleComposition();
    expect(ids(base)).toContain(SYSTEM_PROMPT_ID);
    const off = toggleRow(toggleRow(base, 'systemPrompt'), 'summary');
    expect(ids(off)).not.toContain(SYSTEM_PROMPT_ID);
    expect(ids(off)).not.toContain(SUMMARY_ID);
  });

  it('ツールの行を切っても、会話履歴の発言は送る', () => {
    const contents = (prompt: ReturnType<typeof sampleComposition>): string[] =>
      assembleParts(chat(messages), prompt).map((part) =>
        typeof part.content === 'string' ? part.content : '',
      );
    const off = toggleRow(toggleRow(sampleComposition(), 'edit'), 'choice');
    expect(contents(off)).toEqual(contents(sampleComposition()));
    expect(contents(off)).toContain('hello');
  });
});

describe('動かせない項目の無効の読み戻し', () => {
  it('会話履歴と追加辞書の項目は無効のまま読む（メッセージだけは有効に戻す）', () => {
    const base = sampleComposition();
    const off = ['chatHistory', 'additionalInfo'].reduce(
      (prompt, id) => updatePromptItem(prompt, id, { enabled: false }) ?? prompt,
      base,
    );
    const read = parseComposition(JSON.parse(JSON.stringify(off)));
    const enabled = (id: string): boolean | undefined =>
      read?.items.find((item) => item.id === id)?.enabled;
    expect(enabled('chatHistory')).toBe(false);
    expect(enabled('additionalInfo')).toBe(false);
  });
});

describe('ワークフローごとの入れ切り', () => {
  it('既定は無効。有効にすると onWorkflows に機能名を並べ、もう一度押すと空にする。読み戻しは文字だけを重ねずに残す', () => {
    expect(isWorkflowOn(sampleComposition(), 'w1')).toBe(false);
    const on = toggleWorkflow(sampleComposition(), 'w1');
    expect(on.onWorkflows).toEqual(['w1']);
    expect([isWorkflowOn(on, 'w1'), isWorkflowOn(on, 'w2')]).toEqual([true, false]);
    expect(toggleWorkflow(on, 'w1').onWorkflows).toBeUndefined();
    expect(parseOnWorkflows(['w1', 3, 'w1', 'w2'])).toEqual(['w1', 'w2']);
    expect(parseOnWorkflows([])).toBeUndefined();
  });
});
