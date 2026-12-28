import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { loreRollOf, type LoreEntry } from '@/chat/lore';
import type { EditCallRecord } from '@/chat/types';
import { installLlmPort } from '@/store/ports/llm-port';
import { useChatStore } from '@/store/use-chat-store';
import { useLlmProfilesStore } from '@/store/use-llm-profiles-store';
import { useSettingsStore } from '@/store/use-settings-store';

import {
  chat,
  chatMessage,
  contentText,
  fakeLlmPort,
  loreEntry,
  profile,
  setDefaultLlm,
  type FakeLlmPort,
} from '../helpers/llm';

let port: FakeLlmPort;

const READ_CALL = { id: 'r', name: 'read_dictionary', arguments: '{"dictionary":"Lore"}' };

const systemOf = (at: number): string =>
  (port.requests[at]?.messages ?? [])
    .filter((message) => message.role === 'system')
    .map(contentText)
    .join('\n');

function open(entries: readonly Partial<LoreEntry>[], scanDepth?: number): void {
  const book = {
    id: 'b',
    name: 'Lore',
    scanDepth,
    entries: entries.map((patch) =>
      loreEntry({ depth: { depth: 0, role: 'system' as const }, ...patch }),
    ),
  };
  const history = [
    chatMessage('m1', 'user', ['a dragon']),
    chatMessage('m2', 'assistant', ['it sleeps']),
  ];
  useChatStore.getState().put('c1', chat(history, { lorebooks: [book] }));
}

function send(text: string): void {
  useChatStore.getState().setDraft('c1', text);
  useChatStore.getState().send('c1');
}

async function continueAfterReading(text: string): Promise<void> {
  port.emit({ kind: 'delta', content: text, reasoning: '' });
  port.emit({ kind: 'tool-call', index: 0, ...READ_CALL });
  port.finish();
  const last = () => useChatStore.getState().chats.c1?.messages.at(-1);
  const calls = (): readonly EditCallRecord[] => last()?.candidates.at(-1)?.editCalls ?? [];
  await vi.waitFor(() => expect(calls()).toHaveLength(1));
  const count = port.requests.length;
  useChatStore.getState().approveRead('c1', last()?.id ?? '', 'r');
  await vi.waitFor(() => expect(port.requests).toHaveLength(count + 1));
}

beforeEach(() => {
  port = fakeLlmPort();
  installLlmPort(port);
  useLlmProfilesStore.setState({ profiles: [profile()] });
  useChatStore.setState({ chats: {}, places: {}, saveStates: {}, pending: {}, drafts: {} });
  setDefaultLlm();
  useSettingsStore.setState({ chatPromptEditTools: true });
});

afterEach(() => {
  useChatStore.getState().unload('c1');
  useSettingsStore.setState({ chatPromptEditTools: false });
});

describe('続きを受け取るとき', () => {
  it('見る範囲の端の発言で当たった項目が残り、途中の本文に出た語では当たらない', async () => {
    open([
      { keys: ['dragon'], content: 'Old hit.' },
      { keys: ['castle'], content: 'New hit.' },
    ]);
    send('and then?');
    await continueAfterReading('They reach the castle.');
    expect(systemOf(0)).toContain('Old hit.');
    expect(systemOf(1)).toContain('Old hit.');
    expect(systemOf(1)).not.toContain('New hit.');
  });

  it('検索範囲が 0 件でも、今回のメッセージで当たった項目が残る', async () => {
    open([{ keys: ['sword'], content: 'Sword.' }], 0);
    send('draw the sword');
    await continueAfterReading('It shines.');
    expect(systemOf(1)).toContain('Sword.');
  });

  it('発動率のある項目は、振り直さずに同じ項目を送る', async () => {
    const entries = Array.from({ length: 20 }, (_, index) => ({
      constant: true,
      probability: 50,
      content: `<${String(index)}>`,
    }));
    open(entries);
    send('go');
    await continueAfterReading('Done.');
    const sent = (at: number) => systemOf(at).match(/<\d+>/g) ?? [];
    expect(sent(1)).toEqual(sent(0));
  });
});

describe('発動率を振る数', () => {
  it('候補ごとに変わり、0 以上 1 未満に偏りなく散る', () => {
    const rolls = Array.from({ length: 1000 }, (_, index) =>
      loreRollOf(`c/${String(index)}`)('b', 0),
    );
    expect(rolls.every((value) => value >= 0 && value < 1)).toBe(true);
    const below = rolls.filter((value) => value < 0.3).length;
    expect(below).toBeGreaterThan(240);
    expect(below).toBeLessThan(360);
  });
});
