import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { selectedCandidate } from '@/chat/edit';
import { totalOf } from '@/chat/spent';
import { estimateMessages, estimateTools, inputLimitOf } from '@/chat/tokens';
import type { Candidate } from '@/chat/types';
import { linkIndex } from '@/graph/link-read';
import { nodeInputs } from '@/graph/types';
import { NO_LOOKUP_SCOPES, type LookupScopes } from '@/graph/workflow-edit/scopes';
import { ensurePaneChat, startPaneCleanup } from '@/store/chat/pane-chat';
import { startPaneTemplate } from '@/store/chat/pane-template';
import { acceptProposalNode, confirmProposal, discardProposal } from '@/store/chat/proposal-decide';
import { installLlmPort } from '@/store/ports/llm-port';
import { useAppValuesStore } from '@/store/use-app-values-store';
import { scopesOfTab, useChatPaneStore } from '@/store/use-chat-pane-store';
import { useChatStore } from '@/store/use-chat-store';
import { useDefinitionsStore } from '@/store/use-definitions-store';
import { useGraphStore } from '@/store/use-graph-store';
import { useLlmProfilesStore } from '@/store/use-llm-profiles-store';
import { useSentRequestsStore } from '@/store/use-sent-requests-store';
import { useSettingsStore } from '@/store/use-settings-store';
import { useSystemPromptsStore } from '@/store/use-system-prompts-store';
import { useTabsStore } from '@/store/use-tabs-store';
import { useWorkflowProposalStore } from '@/store/use-workflow-proposal-store';

import { definition, definitionMap, socket, widget } from '../helpers/definitions';
import { contentText, fakeLlmPort, profile, setDefaultLlm, type FakeLlmPort } from '../helpers/llm';

const SOURCE = definition('Source', [widget('text', 'STRING', { multiline: true })], {
  outputs: [{ name: 'OUT', type: 'T' }],
});
const SINK = definition('Sink', [socket('in', 'T')], { outputNode: true });
const DEFINITIONS = definitionMap(SOURCE, SINK);

const SINK_NODE = { type: 'Sink', pos: [0, 0] as [number, number] };
const LOOK = { name: 'look_up', arguments: '{"requests":[{"kind":"workflow"}]}' };
const edit = (...operations: readonly Record<string, unknown>[]): typeof LOOK => ({
  name: 'edit_workflow',
  arguments: JSON.stringify({ title: '足す', operations }),
});
const ADD = { action: 'addNode', classType: 'Source' };

let port: FakeLlmPort;
let stopCleanup: () => void;

const tabId = (): string => useTabsStore.getState().activeId;
const proposal = () => useWorkflowProposalStore.getState().proposals[tabId()];
const nodeTypes = (): string[] =>
  (useGraphStore.getState().workflow?.nodes ?? []).map((node) => node.type);

function last(chatId: string): Candidate {
  const message = useChatStore.getState().chats[chatId]?.messages.at(-1);
  const candidate = message === undefined ? undefined : selectedCandidate(message);
  if (candidate === undefined) throw new Error('候補が無い');
  return candidate;
}

async function reply(chatId: string, content: string, ...calls: readonly (typeof LOOK)[]) {
  const sent = port.requests.length;
  port.emit({ kind: 'delta', content, reasoning: '' });
  calls.forEach((call, index) =>
    port.emit({ kind: 'tool-call', index, id: 'same', name: call.name, arguments: call.arguments }),
  );
  port.finish();
  await vi.waitFor(() => {
    const done = last(chatId).end.kind !== 'streaming';
    if (!done && port.requests.length === sent) throw new Error('まだ');
  });
}

async function send(text: string): Promise<string> {
  const chatId = ensurePaneChat(tabId());
  const sent = port.requests.length;
  useChatStore.getState().setDraft(chatId, text);
  useChatStore.getState().send(chatId);
  await vi.waitFor(() => expect(port.requests.length).toBe(sent + 1));
  return chatId;
}

function allow(more: Partial<LookupScopes> = {}): void {
  const scopes = { flow: true, otherTabs: true, values: false, definitions: true, models: true };
  useChatPaneStore.getState().setScopes(tabId(), { ...scopes, ...more });
}

beforeEach(() => {
  port = fakeLlmPort(['model-a']);
  installLlmPort(port);
  setDefaultLlm();
  useLlmProfilesStore.setState({ profiles: [profile()], checks: {}, learned: {} });
  useDefinitionsStore.of('').setState({ definitions: DEFINITIONS });
  useChatStore.setState({ chats: {}, drafts: {} });
  useSystemPromptsStore.setState({ templates: {} });
  useWorkflowProposalStore.setState({ proposals: {}, decisions: {} });
  useGraphStore.getState().clear();
  useAppValuesStore.getState().clear();
  useGraphStore.getState().loadWorkflow({ nodes: [], links: [] }, 'base');
  useGraphStore.getState().addNode(SINK);
  allow();
  useChatPaneStore.getState().setEditing(tabId(), true);
  stopCleanup = startPaneCleanup();
});

afterEach(() => {
  stopCleanup();
  useDefinitionsStore.of('').setState({ definitions: new Map() });
});

describe('送る指示', () => {
  it('始めは打った文だけを送り、指示もツールも付けない', async () => {
    startPaneTemplate(tabId(), 'blank');
    await send('こんにちは');
    const request = port.requests[0];
    expect(request?.messages).toEqual([{ role: 'user', content: 'こんにちは' }]);
    expect(request?.tools).toBeUndefined();
  });

  it('テンプレートの指示は、会話に出ている文だけを system で先頭に送る', async () => {
    startPaneTemplate(tabId(), 'editFlow');
    const chatId = await send('足して');
    const sent = port.requests[0]?.messages ?? [];
    expect(sent.map((message) => message.role)).toEqual(['system', 'assistant', 'user']);
    const shown = useChatStore.getState().chats[chatId]?.messages[0]?.candidates[0]?.content;
    for (const message of sent.slice(0, 2)) expect(shown).toContain(contentText(message));
    expect(contentText(sent[0] ?? { role: 'user', content: '' })).toContain('# Instructions');
    expect(port.requests[0]?.tools).toHaveLength(3);
  });

  it('選んだシステムプロンプトだけを先頭に送り、消したら送らない。全体の設定は送らない', async () => {
    useSettingsStore.setState({ llmSystemPrompt: '全体の指示' });
    const { add, remove } = useSystemPromptsStore.getState();
    const { id } = add('丁寧', '丁寧に答える');
    startPaneTemplate(tabId(), 'blank');
    const chatId = await send('一つ目');
    expect(JSON.stringify(port.requests[0]?.messages)).not.toContain('指示');
    await reply(chatId, 'はい');

    useChatPaneStore.getState().setSystemTemplate(tabId(), id);
    await send('二つ目');
    expect(port.requests[1]?.messages[0]).toEqual({ role: 'system', content: '丁寧に答える' });
    await reply(chatId, 'はい');

    remove(id);
    await send('三つ目');
    expect(port.requests[2]?.messages.map(({ role }) => role)).not.toContain('system');
    useSettingsStore.setState({ llmSystemPrompt: '' });
  });

  it('システムプロンプトとテンプレートの指示は、1 つの system にまとめて送る', async () => {
    const { id } = useSystemPromptsStore.getState().add('丁寧', '丁寧に答える');
    useChatPaneStore.getState().setSystemTemplate(tabId(), id);
    startPaneTemplate(tabId(), 'editFlow');
    await send('足して');
    const [first, ...rest] = port.requests[0]?.messages ?? [];
    expect(contentText(first ?? { role: 'user', content: '' })).toMatch(
      /^丁寧に答える[\s\S]*# Instructions/,
    );
    expect(rest.map(({ role }) => role)).toEqual(['assistant', 'user']);
  });

  it('編集ツールを外すと、読むツールだけを送り、呼ばれても変更案に当てない', async () => {
    useChatPaneStore.getState().setEditing(tabId(), false);
    const chatId = await send('足して');
    expect(port.requests[0]?.tools).toHaveLength(1);
    expect(JSON.stringify(port.requests[0]?.tools)).toContain('"name":"look_up"');
    await reply(chatId, '', edit(ADD));
    expect(proposal()).toBeUndefined();
    expect(JSON.stringify(port.requests.at(-1)?.messages)).toContain('not_permitted: edit tools');
  });

  it('呼び出しを履歴に持つ会話では、チェックを全部外しても読むツールを送り続ける', async () => {
    const chatId = await send('調べて');
    await reply(chatId, '', LOOK);
    await reply(chatId, '調べました');
    useChatPaneStore.getState().setScopes(tabId(), NO_LOOKUP_SCOPES);
    useChatPaneStore.getState().setEditing(tabId(), false);
    await send('続き');
    expect(port.requests.at(-1)?.tools).toHaveLength(1);
  });
});

describe('送った中身の記録', () => {
  it('ツールの結果を返して続けた回も、同じ候補に送った順で全部残す', async () => {
    useSentRequestsStore.setState({ byKey: {} });
    const chatId = await send('調べて');
    await reply(chatId, '', LOOK);
    await reply(chatId, '調べました');

    const lists = Object.values(useSentRequestsStore.getState().byKey);
    expect(lists).toHaveLength(1);
    expect(lists[0]?.map((item) => item.body)).toEqual(
      port.requests.map((request) => JSON.stringify(request)),
    );
    expect(port.requests).toHaveLength(2);
  });
});

describe('発言に付ける今のフロー', () => {
  const lastUser = (at = -1): string => {
    const sent = port.requests.at(at)?.messages.findLast((message) => message.role === 'user');
    return contentText(sent ?? { role: 'user', content: '' });
  };

  it('許している間は最後の発言の頭にだけ付け、画面の発言は変えない', async () => {
    const chatId = await send('足して');
    expect(lastUser()).toContain('"class":"Sink"');
    expect(lastUser().endsWith('足して')).toBe(true);
    expect(useChatStore.getState().chats[chatId]?.messages[0]?.candidates[0]?.content).toBe(
      '足して',
    );
    await reply(chatId, 'はい');
    await send('次');
    const users = port.requests.at(-1)?.messages.filter((message) => message.role === 'user') ?? [];
    expect(users.map((message) => contentText(message).includes('Sink'))).toEqual([false, true]);
  });

  it('続きには送った時点の写しを使い、編集した後のつながりは結果で返す', async () => {
    const chatId = await send('足して');
    const first = lastUser();
    const link = { action: 'connect', node: '#1', input: 'in', from: 'new', output: 'OUT' };
    await reply(chatId, '', edit({ ...ADD, ref: 'new' }, link));
    expect(lastUser()).toBe(first);
    expect(JSON.stringify(port.requests.at(-1)?.messages.at(-1))).toContain('linksNow');
    await reply(chatId, '足しました');
    await send('次');
    expect(lastUser()).toContain('"class":"Source"');
    expect(lastUser()).toContain('open proposal');
  });

  it('応答の間は送った番号のまま受け、ずれた画面の番号を添え、次の発言で付け直す', async () => {
    useGraphStore.getState().addNode(SINK);
    const chatId = await send('足して');
    const answer = (): string => JSON.stringify(port.requests.at(-1)?.messages.at(-1));
    await reply(chatId, '', edit({ ...ADD, ref: 'new', after: '#1' }));
    const link = { action: 'connect', node: '#2', input: 'in', from: 'new', output: 'OUT' };
    allow({ flow: false });
    await reply(chatId, '', edit(link));
    const second = proposal()?.draft.workflow.nodes.find((node) => node.id === 2);
    expect(nodeInputs(second ?? { id: 0, type: '', pos: [0, 0] })[0]?.link).not.toBeNull();
    expect(answer()).toContain('new is #2 on screen');
    expect(answer()).toContain('#2 is #3 on screen');
    await reply(chatId, '足しました');
    allow();
    await send('次');
    expect(lastUser()).toContain('"node":"#3","class":"Sink"');
    expect(lastUser()).not.toMatch(/"id\d|"id":/);
  });

  it('空から作り直した後は、前の番号を受けない', async () => {
    const chatId = await send('作って');
    const create = { ...edit({ ...ADD, ref: 'a' }), name: 'create_workflow' };
    await reply(chatId, '', create, edit({ action: 'removeNode', node: '#1' }));
    await reply(chatId, '', edit({ action: 'removeNode', node: '#1' }));
    expect(proposal()?.draft.workflow.nodes).toHaveLength(1);
    await reply(chatId, '', edit({ action: 'removeNode', node: 'a' }));
    expect(proposal()?.draft.workflow.nodes).toHaveLength(0);
  });

  it('許していなければ付けず、途中で外したら続きから外す', async () => {
    const chatId = await send('足して');
    allow({ flow: false });
    await reply(chatId, '', LOOK);
    expect(lastUser()).toBe('足して');
  });
});

describe('ツールの往復', () => {
  it('呼び出しを全部行い、呼び出しごとの結果を返して続きを受け取る', async () => {
    const chatId = await send('足して');
    await reply(chatId, '調べます', LOOK, edit(ADD));
    const { messages } = port.requests[1] ?? { messages: [] };
    expect(messages.slice(-3).map((message) => message.role)).toEqual([
      'assistant',
      'tool',
      'tool',
    ]);
    expect(proposal()?.draft.workflow.nodes).toHaveLength(2);
    expect(nodeTypes()).toEqual(['Sink']);

    await reply(chatId, '足しました');
    expect(last(chatId).end.kind).toBe('done');
    expect(last(chatId).content).toBe('調べます\n\n足しました');
  });

  it('途中の応答のトークン数も、発言 1 つの合計に残る', async () => {
    const chatId = await send('調べて');
    port.emit({ kind: 'usage', usage: { prompt: 1000, completion: 10 } });
    await reply(chatId, '', LOOK);
    expect(totalOf(last(chatId))).toMatchObject({ count: 1, usage: { prompt: 1000 } });
    port.emit({ kind: 'usage', usage: { prompt: 3000, completion: 20 } });
    await reply(chatId, '調べました');
    const total = { count: 2, usage: { prompt: 4000, completion: 30 } };
    expect(totalOf(last(chatId))).toMatchObject(total);
    expect(last(chatId).usage?.prompt).toBe(3000);
  });

  it('3 回返したら止めて確かめ、続けるを押すと 3 回足す', async () => {
    const chatId = await send('調べて');
    for (let round = 0; round < 4; round += 1) await reply(chatId, '', LOOK);
    expect(port.requests).toHaveLength(4);
    expect(last(chatId).held).toBe(true);

    useChatStore.getState().continueRounds(chatId);
    await vi.waitFor(() => expect(port.requests).toHaveLength(5));
    for (let round = 0; round < 3; round += 1) await reply(chatId, '', LOOK);
    expect(port.requests).toHaveLength(7);
    expect(last(chatId).held).toBe(true);
  });

  it('返す量は使える残りに合わせて減り、往復を重ねても文脈長を越えない', async () => {
    const nodes = Array.from({ length: 200 }, (_, at) => ({ ...SINK_NODE, id: at + 1 }));
    useGraphStore.getState().loadWorkflow({ nodes, links: [] }, 'large');
    const lengthOf = (): number =>
      contentText(port.requests.at(-1)?.messages.at(-1) ?? { role: 'user', content: '' }).length;

    const wide = await send('調べて');
    await reply(wide, '', LOOK);
    const ample = lengthOf();
    await reply(wide, '終わり');

    const context = 6000;
    useLlmProfilesStore.setState({ learned: { p1: { 'model-a': context } } });
    const chatId = await send('もう一度');
    await reply(chatId, '', LOOK);
    expect(lengthOf()).toBeLessThan(ample / 2);
    for (let round = 0; round < 2; round += 1) await reply(chatId, '', LOOK);
    const request = port.requests.at(-1);
    const sent = estimateMessages(request?.messages ?? []) + estimateTools(request?.tools ?? []);
    expect(sent).toBeLessThan(inputLimitOf(context, undefined) ?? 0);
  });

  it('確かめている間に次を送ると、待っていた呼び出しは行わなかったと伝える', async () => {
    useSettingsStore.setState((state) => ({
      safeguards: { ...state.safeguards, llmToolRoundMax: 1 },
    }));
    const chatId = await send('調べて');
    await reply(chatId, '', LOOK);
    await reply(chatId, '', LOOK);
    expect(last(chatId).held).toBe(true);
    await send('もういい');
    expect(JSON.stringify(port.requests.at(-1)?.messages)).toContain('Not run');
    useSettingsStore.setState((state) => ({
      safeguards: { ...state.safeguards, llmToolRoundMax: 3 },
    }));
  });

  it('途中で切れた応答の呼び出しは当てない', async () => {
    const chatId = await send('足して');
    port.emit({ kind: 'tool-call', index: 0, id: 'a', ...edit(ADD) });
    port.finish({ ok: false, failure: { kind: 'interrupted' } });
    await vi.waitFor(() => expect(last(chatId).end.kind).toBe('failed'));
    expect(proposal()).toBeUndefined();
  });

  it('ほかのタブのワークフローを読めて、入力した値を許しても複数行テキストは返さない', async () => {
    useDefinitionsStore.of('').setState({
      definitions: definitionMap(
        definition('Text', [widget('prompt', 'STRING', { multiline: true })]),
      ),
    });
    const node = { id: 1, type: 'Text', pos: [0, 0] as [number, number] };
    const flow = { nodes: [{ ...node, widgets_values: ['別の秘密'] }], links: [] };
    useGraphStore.getState().loadWorkflow(flow, '別のタブ');
    const other = tabId();
    useTabsStore.getState().addTab();
    allow({ values: true });
    const chatId = await send('別のタブを見て');
    const requests = [{ kind: 'tabs' }, { kind: 'workflow', tab: other, nodes: ['#1'] }];
    await reply(chatId, '', { name: 'look_up', arguments: JSON.stringify({ requests }) });
    const result = JSON.stringify(port.requests.at(-1)?.messages.at(-1));
    expect(result).toContain('別のタブ');
    expect(result).toContain('hiddenTexts');
    expect(result).not.toContain('別の秘密');
  });

  it('番号は、削除の印で残したカードも数えた画面と同じ番号にする', async () => {
    useGraphStore.getState().addNode(SOURCE);
    const chatId = await send('1 番を消して');
    await reply(chatId, '', edit({ action: 'removeNode', node: '#1' }));
    const line = last(chatId).rounds?.[0]?.calls[0]?.report?.lines[0];
    expect(line?.text).toContain('#1');
    await reply(chatId, '', LOOK);
    const result = JSON.parse(port.requests.at(-1)?.messages.at(-1)?.content as string) as unknown;
    expect(result).toMatchObject({ results: [{ nodes: [{ node: '#2' }] }] });
  });

  it('許していない範囲は返さない', async () => {
    const chatId = await send('足して');
    await reply(
      chatId,
      '',
      edit(
        { ...ADD, ref: 'a' },
        { action: 'setInput', node: 'a', input: 'text', value: '秘密の文' },
      ),
    );
    await reply(chatId, '', LOOK);
    const result = port.requests.at(-1)?.messages.at(-1);
    expect(JSON.stringify(result)).not.toContain('秘密の文');
  });
});

describe('変更案の確定と破棄', () => {
  async function propose(): Promise<string> {
    const chatId = await send('足して');
    await reply(
      chatId,
      '',
      edit(
        { ...ADD, ref: 'a' },
        { action: 'connect', from: 'a', output: 'OUT', node: '#1', input: 'in' },
        { action: 'addAppInput', node: 'a', input: 'text' },
        { action: 'setAppInput', node: 'a', input: 'text', value: 'こんにちは' },
      ),
    );
    await reply(chatId, '足しました');
    return chatId;
  }

  it('変更案がある間は編集を止め、確定すると 1 手で反映し、取り消しで値も戻る', async () => {
    await propose();
    useGraphStore.getState().addNode(SOURCE);
    expect(nodeTypes()).toEqual(['Sink']);
    const steps = useGraphStore.getState().history.past.length;

    expect(confirmProposal()).toBe('done');
    expect(nodeTypes()).toHaveLength(2);
    expect(linkIndex(useGraphStore.getState().workflow?.links ?? []).size).toBe(1);
    expect([...useAppValuesStore.getState().values.values()]).toEqual([{ text: 'こんにちは' }]);
    expect(useGraphStore.getState().history.past).toHaveLength(steps + 1);
    expect(useGraphStore.getState().dirty).toBe(true);

    expect(useGraphStore.getState().undo()).toBe(true);
    expect(nodeTypes()).toEqual(['Sink']);
    expect(useAppValuesStore.getState().values.size).toBe(0);
    useGraphStore.getState().redo();
    expect(useAppValuesStore.getState().values.size).toBe(1);
  });

  it('破棄すると元のままで、次の発言に付けるフローで破棄したことを伝える', async () => {
    await propose();
    discardProposal(tabId());
    expect(proposal()).toBeUndefined();
    expect(nodeTypes()).toEqual(['Sink']);
    await send('別の形で');
    expect(JSON.stringify(port.requests.at(-1)?.messages)).toContain('discarded');
  });

  it('ノードを許可すると 1 手で反映し、残りは変更案のまま残って、破棄したことを伝える', async () => {
    await propose();
    const added = proposal()?.draft.workflow.nodes.find((node) => node.type === 'Source')?.id ?? 0;
    const steps = useGraphStore.getState().history.past.length;
    expect(acceptProposalNode(added).outcome).toBe('done');
    expect(nodeTypes().sort()).toEqual(['Sink', 'Source']);
    expect(linkIndex(useGraphStore.getState().workflow?.links ?? []).size).toBe(0);
    expect([...useAppValuesStore.getState().values.values()]).toEqual([{ text: 'こんにちは' }]);
    expect(useGraphStore.getState().history.past).toHaveLength(steps + 1);
    useGraphStore.getState().addNode(SOURCE);
    expect(nodeTypes()).toHaveLength(2);

    discardProposal(tabId());
    expect(nodeTypes()).toHaveLength(2);
    await reply(await send('続き'), '', LOOK);
    expect(JSON.stringify(port.requests.at(-1)?.messages)).toContain('accepted some nodes');
    expect(useGraphStore.getState().undo()).toBe(true);
    expect(nodeTypes()).toEqual(['Sink']);
    expect(useAppValuesStore.getState().values.size).toBe(0);
  });

  it('残りの変更が無くなる許可は、確定と同じに終える', async () => {
    await propose();
    expect(acceptProposalNode(1).nodes.size).toBe(2);
    expect(proposal()).toBeUndefined();
    expect(linkIndex(useGraphStore.getState().workflow?.links ?? []).size).toBe(1);
  });

  it('作っている間にワークフローが替わっていたら反映しない', async () => {
    await propose();
    const current = useGraphStore.getState().workflow;
    if (current === null) throw new Error('ワークフローが無い');
    useGraphStore.setState({ workflow: { ...current, nodes: [] } });
    expect(confirmProposal()).toBe('changed');
    expect(nodeTypes()).toEqual([]);
  });

  it('同じタブに別のワークフローを開いたら、変更案を捨てる', async () => {
    await propose();
    useGraphStore.getState().loadWorkflow({ nodes: [], links: [] }, 'other');
    expect(proposal()).toBeUndefined();
    expect(confirmProposal()).toBe('none');
  });

  it('新しいワークフローは同じ接続先の新しいタブへ入れ、会話も移す', async () => {
    const before = tabId();
    const chatId = await send('作って');
    await reply(chatId, '', {
      name: 'create_workflow',
      arguments: JSON.stringify({ name: 'made', title: '作る', operations: [ADD] }),
    });
    await reply(chatId, '作りました');
    expect(confirmProposal()).toBe('done');
    expect(tabId()).not.toBe(before);
    expect(nodeTypes()).toEqual(['Source']);
    expect(useChatStore.getState().chats[chatId]?.workflowTabId).toBe(tabId());
    expect(scopesOfTab(useChatPaneStore.getState(), tabId()).flow).toBe(true);
    expect(useChatPaneStore.getState().editing[tabId()]).toBe(true);
    expect(useChatPaneStore.getState().scopes[before]).toBeUndefined();
  });

  it('タブを閉じると、会話も変更案も消える', async () => {
    const chatId = await propose();
    const closing = tabId();
    useTabsStore.getState().addTab();
    useTabsStore.getState().closeTab(closing);
    expect(useChatStore.getState().chats[chatId]).toBeUndefined();
    expect(useWorkflowProposalStore.getState().proposals[closing]).toBeUndefined();
    expect(useChatPaneStore.getState().scopes[closing]).toBeUndefined();
  });
});
