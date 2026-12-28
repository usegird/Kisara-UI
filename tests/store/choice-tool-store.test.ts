import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { installLlmPort } from '@/store/ports/llm-port';
import { useChatStore } from '@/store/use-chat-store';
import { useLlmProfilesStore } from '@/store/use-llm-profiles-store';
import { useSettingsStore } from '@/store/use-settings-store';

import { chat, fakeLlmPort, profile, setDefaultLlm, type FakeLlmPort } from '../helpers/llm';

let port: FakeLlmPort;

const toolNames = (): (string | undefined)[] =>
  port.requests
    .at(-1)
    ?.tools?.map((tool) => ('function' in tool ? tool.function.name : tool.type)) ?? [];

beforeEach(() => {
  port = fakeLlmPort();
  installLlmPort(port);
  useLlmProfilesStore.setState({ profiles: [profile()] });
  useChatStore.setState({ chats: {}, places: {}, saveStates: {}, pending: {}, drafts: {} });
  setDefaultLlm();
});

afterEach(() => {
  useChatStore.getState().unload('c1');
  useSettingsStore.setState({ chatChoiceTool: false });
});

describe('選択肢のツール', () => {
  it('機能のタブで切っていれば送らない', () => {
    useSettingsStore.setState({ chatChoiceTool: false });
    useChatStore.getState().put('c1', chat([]));
    useChatStore.getState().setDraft('c1', 'Start');
    useChatStore.getState().send('c1');
    expect(toolNames()).not.toContain('offer_choices');
  });

  it('入れていれば送り、受け取った呼び出しを候補の offered に移す（テンプレートの選択肢の場所は開かない）', async () => {
    useSettingsStore.setState({ chatChoiceTool: true });
    useChatStore.getState().put('c1', chat([]));
    useChatStore.getState().setDraft('c1', 'Start');
    useChatStore.getState().send('c1');
    expect(toolNames()).toContain('offer_choices');
    port.emit({ kind: 'delta', content: 'A hall.', reasoning: '' });
    port.emit({
      kind: 'tool-call',
      index: 0,
      id: 'c',
      name: 'offer_choices',
      arguments: JSON.stringify({ options: ['Left', 'Right'] }),
    });
    port.finish();
    const current = () => useChatStore.getState().chats.c1;
    await vi.waitFor(() =>
      expect(current()?.messages.at(-1)?.candidates[0]?.end.kind).toBe('done'),
    );
    const candidate = current()?.messages.at(-1)?.candidates[0];
    expect(candidate?.offered?.options).toEqual(['Left', 'Right']);
    expect(candidate?.toolCalls).toBeUndefined();
    expect(current()?.choiceArea).toBeUndefined();
  });
});
