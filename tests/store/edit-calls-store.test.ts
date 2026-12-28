import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { startProposalOf } from '@/chat/edit-calls';
import type { Candidate, ChatMessage, EditCallRecord } from '@/chat/types';
import { installLlmPort } from '@/store/ports/llm-port';
import { useChatStore } from '@/store/use-chat-store';
import { useEditCallsStore } from '@/store/use-edit-calls-store';
import { useLlmProfilesStore } from '@/store/use-llm-profiles-store';
import { useSettingsStore } from '@/store/use-settings-store';

import {
  chat,
  chatMessage,
  contentText,
  fakeLlmPort,
  profile,
  setDefaultLlm,
  type FakeLlmPort,
} from '../helpers/llm';

let port: FakeLlmPort;

const current = () => useChatStore.getState().chats.c1;
const lastCandidate = (): Candidate | undefined => current()?.messages.at(-1)?.candidates[0];
const rules = (): string | undefined =>
  current()?.prompt.items.find((item) => item.id === 'rules')?.content;

const UPDATE = JSON.stringify({
  title: 'T',
  changes: [{ target: 'message', index: 2, head: '', content: 'New rules' }],
});

function answered(calls: readonly EditCallRecord[]): ChatMessage {
  const candidate: Candidate = {
    content: 'Done.',
    reasoning: '',
    end: { kind: 'done', reason: 'tool_calls' },
    editCalls: calls,
    sentItems: [{ index: 2, itemId: 'rules' }],
  };
  return { id: 'a1', role: 'assistant', candidates: [candidate], selected: 0 };
}

const writeCall = (dictionary: string): EditCallRecord => ({
  id: 'w',
  name: 'write_dictionary',
  arguments: JSON.stringify({
    title: 'Memo',
    dictionary,
    operations: [{ action: 'add', keywords: ['tea'], content: 'Likes tea', comment: 'Tea' }],
  }),
  state: 'pending',
});

beforeEach(() => {
  port = fakeLlmPort();
  installLlmPort(port);
  useLlmProfilesStore.setState({ profiles: [profile()] });
  useChatStore.setState({ chats: {}, places: {}, saveStates: {}, pending: {}, drafts: {} });
  useEditCallsStore.setState({ records: {} });
  setDefaultLlm();
  useSettingsStore.setState({ chatPromptEditTools: true });
});

afterEach(() => {
  useChatStore.getState().unload('c1');
  useSettingsStore.setState({ chatPromptEditTools: false });
});

describe('送って受け取る', () => {
  it('有効なら書き換えのツールを送り、受け取った呼び出しを候補の editCalls と送った番号の対にする', async () => {
    const prompt = chat().prompt;
    const items = prompt.items.map((item) =>
      item.id === 'rules' ? { ...item, content: 'Old' } : item,
    );
    useChatStore.getState().put('c1', chat([], { prompt: { ...prompt, items } }));
    useChatStore.getState().setDraft('c1', 'Shorter rules');
    useChatStore.getState().send('c1');
    const names = port.requests[0]?.tools?.map((tool) =>
      'function' in tool ? tool.function.name : tool.type,
    );
    expect(names).toEqual(['update_prompt', 'write_dictionary']);
    port.emit({ kind: 'tool-call', index: 0, id: 'u', name: 'update_prompt', arguments: UPDATE });
    port.finish();
    await vi.waitFor(() => expect(lastCandidate()?.end.kind).toBe('done'));
    expect(lastCandidate()?.toolCalls).toBeUndefined();
    expect(lastCandidate()?.sentItems).toContainEqual({ index: 1, itemId: 'rules' });
  });
});

describe('受け取り終えたときに当てる・戻す', () => {
  const { applyAll, revert } = useEditCallsStore.getState();
  const states = () => lastCandidate()?.editCalls?.map((call) => call.state);
  const putCalls = (calls: readonly EditCallRecord[]): void => {
    useChatStore.getState().put('c1', chat([chatMessage('u1', 'user', ['hi']), answered(calls)]));
  };
  const update: EditCallRecord = {
    id: 'u',
    name: 'update_prompt',
    arguments: UPDATE,
    state: 'pending',
  };

  it('確認を待たずに、送った番号で項目を引いて当てる', async () => {
    useChatStore.getState().put('c1', chat([]));
    useChatStore.getState().setDraft('c1', 'Add rules');
    useChatStore.getState().send('c1');
    const added = JSON.stringify({
      title: 'T',
      changes: [{ target: 'newMessage', name: 'Tone', place: 'before', content: 'Be calm' }],
    });
    port.emit({ kind: 'tool-call', index: 0, id: 'u', name: 'update_prompt', arguments: added });
    port.finish();
    await vi.waitFor(() => expect(states()).toEqual(['applied']));
    expect(current()?.prompt.items.find((item) => item.name === 'Tone')?.content).toBe('Be calm');
  });

  it('元に戻すと直前の値にし、元に戻したにする。もう当てない', () => {
    putCalls([update]);
    applyAll('c1', 'a1');
    expect(rules()).toBe('New rules');
    expect(states()).toEqual(['applied']);
    revert('c1', 'a1', 'u');
    expect(rules()).toBe('');
    expect(states()).toEqual(['reverted']);
    applyAll('c1', 'a1');
    expect(rules()).toBe('');
  });

  it('1 件を戻しても、同じ応答のほかの更新は残す', () => {
    putCalls([update, writeCall('Memo')]);
    applyAll('c1', 'a1');
    revert('c1', 'a1', 'u');
    expect(rules()).toBe('');
    expect(current()?.lorebooks?.[0]?.entries).toHaveLength(1);
    expect(states()).toEqual(['reverted', 'applied']);
  });

  it('当てられる所が無い呼び出しは、反映していないのままにする', () => {
    putCalls([writeCall('#memory')]);
    applyAll('c1', 'a1');
    expect(states()).toEqual(['pending']);
  });
});

describe('読み取りを承認した続き', () => {
  it('辞書の中身を結果にして続きを同じ候補に受け取り、終えたら読ませたにする', async () => {
    const read: EditCallRecord = {
      id: 'r',
      name: 'read_dictionary',
      arguments: '{"dictionary":"Places"}',
      state: 'pending',
    };
    const books = [{ id: 'b', name: 'Places', entries: [] }];
    const message = answered([read]);
    useChatStore
      .getState()
      .put('c1', chat([chatMessage('u1', 'user', ['hi']), message], { lorebooks: books }));
    useChatStore.getState().approveRead('c1', 'a1', 'r');
    const sent = port.requests[0]?.messages ?? [];
    expect(sent.at(-1)).toMatchObject({ role: 'tool', tool_call_id: 'r' });
    const result = sent.at(-1);
    expect(result === undefined ? '' : contentText(result)).toContain('Dictionary "Places"');
    port.emit({ kind: 'delta', content: 'Nothing there.', reasoning: '' });
    port.finish();
    await vi.waitFor(() => expect(lastCandidate()?.end.kind).toBe('done'));
    expect(lastCandidate()?.content).toBe('Done.\n\nNothing there.');
    expect(lastCandidate()?.editCalls?.[0]?.state).toBe('approved');
  });
});

describe('続きに付ける署名', () => {
  it.each([
    { to: 'p1', signature: 'SIG' },
    { to: 'p2', signature: undefined },
  ])('p1 から届いた署名を、$to へ送る続きに付けるのは同じ設定のときだけ', async (row) => {
    const other = profile({ id: 'p2', baseUrl: 'http://y/v1' });
    useLlmProfilesStore.setState({ profiles: [profile(), other] });
    const lorebooks = [{ id: 'b', name: 'Places', entries: [] }];
    useChatStore.getState().put('c1', chat([], { lorebooks }));
    useChatStore.getState().setDraft('c1', 'Read it');
    useChatStore.getState().send('c1');
    port.emit({
      kind: 'tool-call',
      index: 0,
      id: 'r',
      name: 'read_dictionary',
      arguments: '{"dictionary":"Places"}',
      signature: 'SIG',
    });
    port.finish();
    await vi.waitFor(() => expect(lastCandidate()?.end.kind).toBe('done'));

    useSettingsStore.setState({ llmProfileId: row.to });
    const id = current()?.messages.at(-1)?.id ?? '';
    useChatStore.getState().approveRead('c1', id, lastCandidate()?.editCalls?.[0]?.id ?? '');
    const calls = port.requests[1]?.messages.flatMap((message) =>
      'tool_calls' in message ? message.tool_calls : [],
    );
    expect(calls).toHaveLength(1);
    expect(calls?.[0]?.extra_content?.google.thought_signature).toBe(row.signature);
  });
});

describe('相談中の送るツール', () => {
  it('相談の初期メッセージがある会話でも、機能のタブで切っていれば書き換えのツールを送らない', () => {
    useSettingsStore.setState({ chatPromptEditTools: false });
    const greeting = '```kisara-context\n{}\n```';
    useChatStore.getState().put('c1', chat([chatMessage('a0', 'assistant', [greeting])]));
    useChatStore.getState().setDraft('c1', 'Make it shorter');
    useChatStore.getState().send('c1');
    const names =
      port.requests[0]?.tools?.map((tool) =>
        'function' in tool ? tool.function.name : tool.type,
      ) ?? [];
    expect(names).not.toContain('update_prompt');
    expect(names).not.toContain('write_dictionary');
    expect(names).toContain('start_chat');
  });

  it('始める案は /purge と最初の発言の文になり、送るとそれまでを送らない印を付けて発言を送る', async () => {
    const greeting = '```kisara-context\n{}\n```';
    const start: EditCallRecord = {
      id: 's',
      name: 'start_chat',
      arguments: '{"message":"Let us begin."}',
      state: 'pending',
    };
    useChatStore
      .getState()
      .put('c1', chat([chatMessage('a0', 'assistant', [greeting]), answered([start])]));
    const proposal = startProposalOf(current());
    expect(proposal).toBe('/purge\nLet us begin.');
    useChatStore.getState().setDraft('c1', proposal ?? '');
    useChatStore.getState().send('c1');
    await vi.waitFor(() => expect(port.requests).toHaveLength(1));
    expect(current()?.purgedUpTo).toBe('a1');
    expect(startProposalOf(current())).toBeNull();
    const sent = port.requests[0]?.messages ?? [];
    expect(sent.at(-1)).toMatchObject({ role: 'user' });
    expect(JSON.stringify(sent)).not.toContain('kisara-context');
    expect(JSON.stringify(sent)).toContain('Let us begin.');
  });
});

describe('ダイアログで出す辞書への書き込み', () => {
  const stepCall: EditCallRecord = {
    id: 's',
    name: 'write_dictionary',
    arguments: JSON.stringify({
      dictionary: '章立て',
      dialog: true,
      operations: [
        { action: 'add', comment: '第1章', content: 'Return.', constant: true },
        { action: 'add', comment: '第2章', content: 'Next.', constant: true, enabled: false },
      ],
    }),
    state: 'pending',
  };

  it('任意の名前の辞書を作り、ダイアログで出し、項目は案の有効のまま足す', () => {
    const message = answered([stepCall]);
    useChatStore.getState().put('c1', chat([chatMessage('u1', 'user', ['hi']), message]));
    useEditCallsStore.getState().applyAll('c1', 'a1');
    const book = current()?.lorebooks?.find((item) => item.name === '章立て');
    expect(book?.dialog).toEqual({ place: 'right' });
    expect(book?.entries.map((entry) => [entry.content, entry.enabled])).toEqual([
      ['Return.', true],
      ['Next.', false],
    ]);
  });
});
