// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { ChatExtensionPanel } from '@/components/llm/side-panel/ChatExtensionPanel';
import type { Workflow } from '@/graph/types';
import { withWorkflowTool } from '@/graph/workflow-tool';
import { memoryTable } from '@/store/persist/chat-repo';
import { installEmbeddingPort } from '@/store/ports/embedding-port';
import { installDictionaryTable, useDictionariesStore } from '@/store/use-dictionaries-store';
import { useSettingsStore } from '@/store/use-settings-store';
import { EMPTY_SNAPSHOT, useTabsStore } from '@/store/use-tabs-store';
import { useTermsStore } from '@/store/use-terms-store';

import { fakeEmbeddingPort } from '../helpers/embedding';

const BYPASS = '実行前の確認を省く';

beforeEach(() => {
  installEmbeddingPort(fakeEmbeddingPort());
  installDictionaryTable(memoryTable());
  useDictionariesStore.setState({ dictionaries: {}, loaded: true });
  useSettingsStore.setState({
    chatComfyToolsSkipConfirm: false,
  });
  useTermsStore.setState({ bypass: null });
});

afterEach(() => {
  cleanup();
  installDictionaryTable(null);
  useSettingsStore.setState({ chatComfyToolsSkipConfirm: false });
  useTermsStore.setState({ bypass: null });
});

describe('実行前の確認を省く', () => {
  it('入れるときに注意を出し、やめたら入れず、合意も残さない', () => {
    render(<ChatExtensionPanel />);
    fireEvent.click(screen.getByRole('checkbox', { name: BYPASS }));
    expect(screen.getByRole('alertdialog').textContent).toContain('意図しないワークフローの処理');
    fireEvent.click(screen.getByRole('button', { name: 'キャンセル' }));
    expect(useSettingsStore.getState().chatComfyToolsSkipConfirm).toBe(false);
    expect(useTermsStore.getState().bypass).toBeNull();
  });

  it('理解したを押すと入れて、合意の時刻を残す。外すときは注意を出さない', () => {
    render(<ChatExtensionPanel />);
    fireEvent.click(screen.getByRole('checkbox', { name: BYPASS }));
    expect(screen.getByRole('alertdialog').textContent).toContain('ワークフロー実行の確認スキップ');
    fireEvent.click(screen.getByRole('button', { name: '理解した' }));
    expect(useSettingsStore.getState().chatComfyToolsSkipConfirm).toBe(true);
    expect(useTermsStore.getState().bypass?.acceptedAt).toBeTypeOf('string');
    fireEvent.click(screen.getByRole('checkbox', { name: BYPASS }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(useSettingsStore.getState().chatComfyToolsSkipConfirm).toBe(false);
  });
});

describe('機能のタブのカードの並び', () => {
  it('Comfy・選択肢・辞書更新・サイコロ・近似判定・表情・Web 検索の順で、動的追加辞書のカードは置かない', () => {
    const { container } = render(<ChatExtensionPanel />);
    const titles = [...container.querySelectorAll('section')].map(
      (section) => section.querySelector('label, h3, p')?.textContent ?? '',
    );
    expect(titles[0]).toContain('Comfy Workflow');
    expect(titles.at(-1)).toContain('Web 検索');
    expect(screen.queryByRole('checkbox', { name: '動的追加辞書' })).toBeNull();
  });
});

describe('Web 検索のカード', () => {
  it('機能のタブの末尾に、使用ツールと 2 つの上限の欄を置く', () => {
    render(<ChatExtensionPanel />);
    expect(screen.getByText('Web 検索')).toBeTruthy();
    expect(screen.getByRole('combobox', { name: '使用ツール' })).toBeTruthy();
    expect(screen.getByRole('spinbutton', { name: 'max_tool_calls' })).toBeTruthy();
    expect(screen.getByRole('spinbutton', { name: 'max_content_tokens' })).toBeTruthy();
  });
});

const emptyWorkflow = (): Workflow => ({ nodes: [], links: [] });

function openTabs(items: readonly { readonly id: string; readonly tool: string | null }[]): void {
  const tool = (name: string) => ({ name, description: '', params: [], outputs: [] });
  useTabsStore.setState({
    tabs: items.map((item) => ({ id: item.id, kind: 'workflow', comfyUrl: '' as const })),
    activeId: 'chat',
    snapshots: Object.fromEntries(
      items.map((item) => [
        item.id,
        {
          ...EMPTY_SNAPSHOT,
          name: `tab ${item.id}`,
          workflow:
            item.tool === null
              ? emptyWorkflow()
              : withWorkflowTool(emptyWorkflow(), tool(item.tool)),
        },
      ]),
    ),
  });
}

describe('Comfy Workflow の一覧', () => {
  afterEach(() => {
    useTabsStore.setState({ tabs: [], snapshots: {} });
  });

  it('呼び出し設定のある開いたタブだけを並べ、1 件ごとのチェックは置かない。閉じたら消す', () => {
    openTabs([
      { id: 'w1', tool: 'make_image' },
      { id: 'w2', tool: null },
    ]);
    render(<ChatExtensionPanel />);
    const list = screen.getByRole('list', { name: '開いているワークフロー' });
    expect(within(list).getByText('tab w1')).toBeTruthy();
    expect(within(list).queryByText('tab w2')).toBeNull();
    expect(within(list).queryByRole('checkbox')).toBeNull();
    act(() => useTabsStore.setState({ tabs: [], snapshots: {} }));
    expect(within(list).queryByText('tab w1')).toBeNull();
  });

  it('i ボタンで設定を開き、見るだけなので欄ではなく文字で全文を出す', () => {
    openTabs([{ id: 'w1', tool: 'make_image' }]);
    render(<ChatExtensionPanel />);
    fireEvent.click(screen.getByRole('button', { name: 'tab w1 の設定を見る' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('make_image')).toBeTruthy();
    expect(within(dialog).queryByRole('textbox')).toBeNull();
  });
});
