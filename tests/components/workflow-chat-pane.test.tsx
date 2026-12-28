// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { RoundCall } from '@/chat/round-types';
import type { Candidate } from '@/chat/types';
import { SidePanel } from '@/components/comfy/SidePanel';
import { totalHoverOf } from '@/components/llm/side-panel/prompt-summary';
import {
  headerInsetOf,
  paneHeightOf,
  paneWidthOf,
} from '@/components/llm/workflow-chat/pane-region';
import { WorkflowChatPane } from '@/components/llm/workflow-chat/WorkflowChatPane';
import { LOOKUP_SCOPES, type LookupScopes } from '@/graph/workflow-edit/scopes';
import type { AnchorRect, Rects } from '@/hooks/ui/use-anchor-registry';
import { ensurePaneChat, renewPaneChat } from '@/store/chat/pane-chat';
import { startPaneTemplate } from '@/store/chat/pane-template';
import { installLlmPort } from '@/store/ports/llm-port';
import { scopesOfTab, useChatPaneStore } from '@/store/use-chat-pane-store';
import { useChatStore } from '@/store/use-chat-store';
import { useDefinitionsStore } from '@/store/use-definitions-store';
import { useGraphStore } from '@/store/use-graph-store';
import { useLlmConnectDialogStore } from '@/store/use-llm-connect-dialog-store';
import { useSettingsStore } from '@/store/use-settings-store';
import { useSidePanelStore } from '@/store/use-side-panel-store';
import { useSystemPromptsStore } from '@/store/use-system-prompts-store';
import { useTabsStore } from '@/store/use-tabs-store';

import { definition, definitionMap, widget } from '../helpers/definitions';
import { stubMissingDom } from '../helpers/dom';
import { LEAK_ALLOWANCE, LEAK_ROUNDS, leakWatch } from '../helpers/leak';
import { chatMessage, fakeLlmPort } from '../helpers/llm';

const tabId = (): string => useTabsStore.getState().activeId;

const NOTE = {
  id: 1,
  type: 'Text',
  pos: [0, 0] as [number, number],
  widgets_values: ['秘密の文'],
};

const LOOK: RoundCall = {
  id: 'call-1',
  name: 'look_up',
  arguments: '{}',
  result: '{}',
  report: {
    title: '情報を取得 1 件',
    lines: [{ text: 'ワークフロー全体', ok: true }],
    tokens: 120,
    omitted: 0,
    denied: ['values'],
  },
};

function withRound(extra: Partial<Candidate> = {}): string {
  const chatId = ensurePaneChat(tabId());
  const reply = chatMessage('a1', 'assistant', ['調べます。続きの文']);
  const [candidate] = reply.candidates;
  if (candidate === undefined) throw new Error('候補が無い');
  const rounds = [{ contentTo: '調べます。'.length, calls: [LOOK] }];
  const { chats, put } = useChatStore.getState();
  const chat = chats[chatId];
  if (chat === undefined) throw new Error('会話が無い');
  put(chatId, {
    ...chat,
    messages: [
      chatMessage('u1', 'user', ['足して']),
      { ...reply, candidates: [{ ...candidate, rounds, ...extra }] },
    ],
  });
  return chatId;
}

function PaneBesideColumn(): React.ReactElement {
  const open = useSidePanelStore((state) => state.chatOpen);
  return (
    <>
      <SidePanel />
      {open ? <WorkflowChatPane tabId={tabId()} /> : null}
    </>
  );
}

const scopes = (): LookupScopes => scopesOfTab(useChatPaneStore.getState(), tabId());

beforeEach(() => {
  stubMissingDom();
  installLlmPort(fakeLlmPort(['model-a']));
  useLlmConnectDialogStore.setState({ requested: false, dismissed: true });
  useChatStore.setState({ chats: {}, drafts: {} });
  useSidePanelStore.setState({ tab: 'queue', chatOpen: false, chatSlide: null });
  useChatPaneStore.setState({ scopes: {}, editing: {}, systemTemplates: {} });
  useSystemPromptsStore.setState({ templates: {} });
});

afterEach(() => {
  cleanup();
  useSettingsStore.getState().setSidePanelDock('right');
});

describe('端から出す枠の大きさ', () => {
  const rect = (left: number, top: number, right: number, bottom: number): AnchorRect =>
    ({ left, top, right, bottom }) as AnchorRect;
  const widths = { cards: 400, variables: 230, queue: 210, chatPane: 0 };
  const rects: Rects = new Map([
    ['shell', rect(0, 0, 1220, 800)],
    ['comfyBody', rect(250, 40, 1000, 800)],
    ['comfyHost', rect(250, 40, 1900, 5000)],
  ]);

  it('右の幅は、決めていなければ変数の列の左端まで、広げてもカードの列が見える所まで', () => {
    expect(paneWidthOf(rects, widths, false)).toBe(450);
    expect(paneWidthOf(rects, { ...widths, chatPane: 1500 }, false)).toBe(570);
    expect(paneWidthOf(rects, { ...widths, chatPane: 100 }, false)).toBe(320);
    expect(paneWidthOf(rects, widths, true)).toBe(1220);
    expect(paneWidthOf(new Map(), widths, false)).toBe(0);
  });

  it('× は下に隠れた開け閉めのアイコンに揃え、見出しの外にあれば左右だけ揃える', () => {
    const pane: Rects = new Map([...rects, ['chatPane', rect(770, 0, 1220, 800)]]);
    const fixed = { top: 4, right: 4 };
    const tabs = new Map([...pane, ['tabsToggle', rect(1180, 4, 1208, 32)]]);
    expect(headerInsetOf(tabs, 'right')).toEqual({ top: 4, right: 12 });
    expect(headerInsetOf(tabs, 'bottom')).toEqual(fixed);
    const rail = new Map([...pane, ['railToggle', rect(1184, 132, 1212, 160)]]);
    expect(headerInsetOf(rail, 'right')).toEqual({ top: 4, right: 8 });
    expect(headerInsetOf(pane, 'right')).toEqual(fixed);
  });

  it('下の高さは、決めていなければ画面の半分、広げても上に本体が見える所まで', () => {
    expect(paneHeightOf(rects, 0)).toBe(400);
    expect(paneHeightOf(rects, 1500)).toBe(680);
    expect(paneHeightOf(rects, 100)).toBe(240);
    expect(paneHeightOf(new Map(), 0)).toBe(0);
  });
});

describe('出し入れの動き', () => {
  it('開閉したときだけ動きの向きを付け、終わったら外す', () => {
    const state = useSidePanelStore.getState;
    state().setChatOpen(true);
    expect(state().chatSlide).toBe('in');
    state().endChatSlide();
    state().setTab('history');
    expect(state()).toMatchObject({ chatOpen: false, chatSlide: 'out' });
    state().endChatSlide();
    state().setTab('queue');
    expect(state().chatSlide).toBeNull();
  });
});

describe('右の列のアイコン', () => {
  it('押すと開き、もう一度押すか、選んでいるタブを押すと閉じる', () => {
    render(<SidePanel />);
    const icon = screen.getByRole('button', { name: 'LLM と相談' });
    fireEvent.click(icon);
    expect(icon.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(icon);
    expect(useSidePanelStore.getState().chatOpen).toBe(false);
    fireEvent.click(icon);
    fireEvent.click(screen.getByRole('tab', { name: 'タスク' }));
    expect(useSidePanelStore.getState()).toMatchObject({ chatOpen: false, tab: 'queue' });
  });

  it('下に置いたときだけ、縦に並ぶタブの後ろに LLM の文字を添える', () => {
    render(<SidePanel />);
    expect(screen.getByRole('button', { name: 'LLM と相談' }).textContent).toBe('');
    act(() => useSettingsStore.getState().setSidePanelDock('bottom'));
    const icon = screen.getByRole('button', { name: 'LLM と相談' });
    expect(icon.textContent).toBe('LLM');
    const last = screen.getByRole('tab', { name: '設定' });
    expect(last.compareDocumentPosition(icon)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('送った会話がある間だけ、名前と背景で伝える。案内を置いただけでは付けない', () => {
    act(() => startPaneTemplate(tabId(), 'editFlow'));
    render(<SidePanel />);
    expect(screen.getByRole('button', { name: 'LLM と相談' }).className).not.toContain('success');
    act(() => void withRound());
    const icon = screen.getByRole('button', { name: 'LLM と相談（会話あり）' });
    expect(icon.className).toContain('bg-success');
    act(() => void renewPaneChat(tabId()));
    expect(screen.getByRole('button', { name: 'LLM と相談' })).toBe(icon);
  });

  it('応答を受け取っている間だけ、色を反転して名前でも伝える', () => {
    withRound({ end: { kind: 'streaming' } });
    render(<SidePanel />);
    const icon = screen.getByRole('button', { name: 'LLM と相談（応答中）' });
    expect(icon.className).toContain('bg-foreground text-background');
    expect(icon.className).not.toContain('success');
    act(() => void withRound());
    expect(icon.getAttribute('aria-label')).toBe('LLM と相談（会話あり）');
    expect(icon.className).not.toContain('text-background');
  });

  it('続けるかの確かめを待っていることを名前で伝える', () => {
    withRound({ held: true });
    render(<SidePanel />);
    expect(screen.getByRole('button', { name: /確認待ち/ })).toBeDefined();
  });
});

describe('LLM ペイン', () => {
  it('発言が無ければ編集の始め方を出し、アバター・フォーク・ワークフローの実行は出さない', () => {
    render(<WorkflowChatPane tabId={tabId()} />);
    expect(screen.getByText(/編集ツールがプリセットされます/)).toBeDefined();
    act(() => void withRound());
    expect(screen.queryByRole('button', { name: 'フォーク' })).toBeNull();
    expect(screen.queryByRole('button', { name: /ワークフローを実行/ })).toBeNull();
  });

  it('本文・呼び出しのカード・続きの本文の順に並べる', () => {
    withRound();
    render(<WorkflowChatPane tabId={tabId()} />);
    const text = screen.getByRole('log').textContent;
    const at = ['調べます。', '情報を取得 1 件', '続きの文'].map((part) => text.indexOf(part));
    expect(at).toEqual([...at].sort((left, right) => left - right));
    expect(at).not.toContain(-1);
  });

  it('LLM が許していない範囲を求めたら印を出し、許すと消える', () => {
    withRound();
    render(<WorkflowChatPane tabId={tabId()} />);
    expect(screen.getByText('LLM がこの範囲を求めました')).toBeDefined();
    fireEvent.click(screen.getByRole('checkbox', { name: /入力した値/ }));
    expect(scopes().values).toBe(true);
    expect(screen.queryByText('LLM がこの範囲を求めました')).toBeNull();
  });

  it('編集ツールと範囲 5 つを並べてどれも切っておき、見出しの文字は出さない', () => {
    render(<WorkflowChatPane tabId={tabId()} />);
    const boxes = screen.getAllByRole<HTMLInputElement>('checkbox');
    expect(boxes.map((box) => [box.labels?.[0]?.textContent, box.checked])).toEqual([
      ['編集ツール', false],
      ['このタブのフロー', false],
      ['入力した値', false],
      ['他のタブ', false],
      ['ノード定義', false],
      ['モデル一覧', false],
    ]);
    expect(screen.queryByText('LLM に送信できる範囲')).toBeNull();
  });

  it('送信内容は許した範囲だけを出し、開いたまま切り替えると変わる', () => {
    useGraphStore.getState().loadWorkflow({ nodes: [NOTE], links: [] }, 'base');
    useDefinitionsStore.of('').setState({
      definitions: definitionMap(
        definition('Text', [widget('prompt', 'STRING', { multiline: true })]),
      ),
    });
    render(<WorkflowChatPane tabId={tabId()} />);
    fireEvent.click(screen.getByRole('button', { name: 'フローを編集' }));
    fireEvent.click(screen.getByRole('button', { name: '送信内容' }));
    const dialog = screen.getByRole('dialog', { name: '送信内容' });
    expect(dialog.textContent).toContain('look_up');
    expect(dialog.textContent).toContain('hiddenTexts');
    expect(dialog.textContent).toContain('まだ取得していません');
    expect(dialog.textContent).not.toContain('秘密の文');
    fireEvent.click(screen.getByRole('checkbox', { name: /入力した値/ }));
    expect(dialog.textContent).toContain('秘密の文');
    act(() => useChatPaneStore.getState().setScope(tabId(), 'flow', false));
    expect(dialog.textContent).not.toContain('秘密の文');
    act(() => useChatPaneStore.getState().setScope(tabId(), 'flow', true));
    useDefinitionsStore.of('').setState({ definitions: new Map() });
    useGraphStore.getState().clear();
  });

  it('テンプレートを押すと要る範囲だけを許し、案内を置く。押し直すと替わり、送ると消える', () => {
    render(<WorkflowChatPane tabId={tabId()} />);
    expect(screen.getByRole('heading', { name: 'LLM と相談' })).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'フローを編集' }));
    const granted = (): string[] => LOOKUP_SCOPES.filter((scope) => scopes()[scope]);
    expect(granted()).toEqual(['flow', 'definitions', 'models']);
    const edits = screen.getByRole<HTMLInputElement>('checkbox', { name: '編集ツール' });
    expect(edits.checked).toBe(true);
    expect(screen.getByRole('log').textContent).toContain('フローの編集を手伝います');
    fireEvent.click(screen.getByRole('button', { name: 'プロンプトを相談' }));
    expect(granted()).toEqual(['flow', 'values']);
    const log = screen.getByRole('log').textContent;
    expect(log).toContain('プロンプトの相談に乗ります');
    expect(log).not.toContain('フローの編集を手伝います');
    expect(screen.getByRole('textbox', { name: 'メッセージ' })).toBe(document.activeElement);
    fireEvent.click(screen.getByRole('button', { name: '空のチャット' }));
    expect(granted()).toEqual([]);
    expect(edits.checked).toBe(false);
    expect(screen.getByRole('log').textContent).not.toContain('プロンプトの相談に乗ります');
    act(() => void withRound());
    expect(screen.queryByRole('button', { name: 'フローを編集' })).toBeNull();
  });

  it('テンプレートの設定と指示を付加情報に出す', () => {
    render(<WorkflowChatPane tabId={tabId()} />);
    fireEvent.click(screen.getByRole('button', { name: 'フローを編集' }));
    const block = screen.getByText('送る付加情報').closest('details');
    expect(block?.textContent).toContain('Not allowed: long text values ("入力した値")');
    expect(block?.textContent).toContain('Edits go into a proposal');
  });

  it('見出しでシステムプロンプトを選ぶと送る量が増え、会話を消しても残り、外せる', () => {
    useSystemPromptsStore.getState().add('丁寧', '丁寧に答える。'.repeat(50));
    withRound();
    render(<WorkflowChatPane tabId={tabId()} />);
    const select = (): HTMLSelectElement =>
      screen.getByRole('combobox', { name: 'システムプロンプトのテンプレート' });
    const tokens = (): string => screen.getByTitle(totalHoverOf(null, undefined)).textContent;
    expect(select().selectedOptions[0]?.textContent).toBe('(system prompt)');
    const before = tokens();
    const id = select().options[1]?.value;
    fireEvent.change(select(), { target: { value: id } });
    expect(tokens()).not.toBe(before);
    fireEvent.click(screen.getByRole('button', { name: '会話をクリア' }));
    fireEvent.click(screen.getByRole('button', { name: 'クリアする' }));
    expect(select().value).toBe(id);
    fireEvent.change(select(), { target: { value: '' } });
    expect(useChatPaneStore.getState().systemTemplates).toEqual({});
  });

  it('/clear で会話を消しても、選んだ範囲は残す。ほかのタブには効かない', () => {
    withRound();
    render(<WorkflowChatPane tabId={tabId()} />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'モデル一覧' }));
    fireEvent.click(screen.getByRole('button', { name: '会話をクリア' }));
    fireEvent.click(screen.getByRole('button', { name: 'クリアする' }));
    expect(screen.getByRole<HTMLInputElement>('checkbox', { name: 'モデル一覧' }).checked).toBe(
      true,
    );
    expect(scopesOfTab(useChatPaneStore.getState(), 'ほかのタブ').models).toBe(false);
  });

  it('送信内容の右に、打ちかけを足した量と上限を出す', () => {
    render(<WorkflowChatPane tabId={tabId()} />);
    const count = (): number =>
      Number(/約 ([\d,]+)/.exec(screen.getByRole('group').textContent)?.[1]?.replaceAll(',', ''));
    const before = count();
    expect(before).toBe(0);
    expect(screen.getByTitle(totalHoverOf(null, undefined)).textContent).toMatch(/^約 0 トークン/);
    const input = screen.getByRole('textbox', { name: 'メッセージ' });
    fireEvent.change(input, { target: { value: '長い文'.repeat(200) } });
    expect(count()).toBeGreaterThan(before + 100);
  });

  it('回数を使い切ったら続けるかを尋ね、終えると確かめを消す', () => {
    withRound({ held: true });
    render(<WorkflowChatPane tabId={tabId()} />);
    expect(screen.getByRole('button', { name: '続ける（あと 3 回）' })).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'ここで終える' }));
    expect(screen.queryByRole('button', { name: '続ける（あと 3 回）' })).toBeNull();
  });

  it('× で閉じて開き直しても、会話と打ちかけが残る', () => {
    const chatId = withRound();
    render(<PaneBesideColumn />);
    fireEvent.click(screen.getByRole('button', { name: 'LLM と相談（会話あり）' }));
    const input = (): HTMLTextAreaElement => screen.getByRole('textbox', { name: 'メッセージ' });
    fireEvent.change(input(), { target: { value: '打ちかけ' } });
    fireEvent.click(screen.getByRole('button', { name: 'LLM ペインを閉じる' }));
    expect(screen.queryByRole('log')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'LLM と相談（会話あり）' }));
    expect(screen.getByRole('log').textContent).toContain('続きの文');
    expect(input().value).toBe('打ちかけ');
    expect(useChatStore.getState().chats[chatId]?.messages).toHaveLength(2);
  });

  it('/ で /clear だけを案内し、確かめてから会話を消す。ほかのコマンドは送らない', () => {
    const chatId = withRound();
    render(<WorkflowChatPane tabId={tabId()} />);
    const input = screen.getByRole('textbox', { name: 'メッセージ' });
    const send = (value: string): void => {
      fireEvent.change(input, { target: { value } });
      fireEvent.keyDown(input, { key: 'Enter' });
    };
    fireEvent.change(input, { target: { value: '/' } });
    const hints = screen.getByRole('list', { name: 'コマンドの候補' });
    expect(hints.textContent).toContain('/clear');
    expect(hints.textContent).not.toContain('/purge');
    send('/purge');
    expect(screen.getByRole('alert').textContent).toContain('/purge');
    send('/clear');
    expect(useChatStore.getState().chats[chatId]?.messages).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'クリアする' }));
    expect(screen.queryByText(/続きの文/)).toBeNull();
    expect(useChatStore.getState().chats[chatId]).toBeUndefined();
    expect(screen.getByText(/編集ツールがプリセットされます/)).toBeDefined();
  });

  it('ペインの中の Esc で閉じ、焦点をアイコンに戻す', () => {
    render(<PaneBesideColumn />);
    fireEvent.click(screen.getByRole('button', { name: 'LLM と相談' }));
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'メッセージ' }));
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'メッセージ' }), { key: 'Escape' });
    expect(useSidePanelStore.getState().chatOpen).toBe(false);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'LLM と相談' }));
  });

  it('開け閉めを繰り返しても、閉じたペインの要素が残らない', async () => {
    withRound();
    const leak = leakWatch();
    for (let round = 0; round < LEAK_ROUNDS; round += 1) {
      const view = render(<WorkflowChatPane tabId={tabId()} />);
      leak.watch(screen.getByRole('log'));
      view.unmount();
      cleanup();
    }
    expect(await leak.survivors()).toBeLessThanOrEqual(LEAK_ALLOWANCE);
  });
});
