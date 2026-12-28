// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { App } from '@/App';
import { PANELS } from '@/components/comfy/side-panel-tabs';
import { installEmbeddingPort } from '@/store/ports/embedding-port';
import { installLlmPort } from '@/store/ports/llm-port';
import { useChatSidePanelStore, type ChatSidePanelTab } from '@/store/use-chat-side-panel-store';
import { useChatStore } from '@/store/use-chat-store';
import { useDefinitionsStore } from '@/store/use-definitions-store';
import { useDiagnosticsDialogStore } from '@/store/use-diagnostics-dialog-store';
import { useGraphStore } from '@/store/use-graph-store';
import { useLlmConnectDialogStore } from '@/store/use-llm-connect-dialog-store';
import { useLlmProfilesStore } from '@/store/use-llm-profiles-store';
import { useSettingsStore } from '@/store/use-settings-store';
import { useSidePanelStore } from '@/store/use-side-panel-store';
import { useStorageDialogStore } from '@/store/use-storage-dialog-store';
import { useTabsStore } from '@/store/use-tabs-store';

import { severeViolations } from '../helpers/axe';
import { acceptTerms } from '../helpers/connection';
import { definitionMap } from '../helpers/definitions';
import { stubMissingDom } from '../helpers/dom';
import { fakeEmbeddingPort } from '../helpers/embedding';
import { chainWorkflow, STEP } from '../helpers/flow-canvas';
import { chat, chatMessage, fakeLlmPort, loreEntry, profile, setDefaultLlm } from '../helpers/llm';

vi.mock('@/hooks/run/use-queue-watch', () => ({ useQueueWatch: () => undefined }));

const CARDS = 4;

const CHAT_TABS: readonly ChatSidePanelTab[] = ['prompt', 'generation', 'extension', 'settings'];

const SETTLE_MS = 300;

const DIALOG_TIMEOUT_MS = 5000;

async function settle(): Promise<void> {
  await act(() => new Promise((resolve) => setTimeout(resolve, SETTLE_MS)));
}

beforeEach(() => {
  stubMissingDom();
  acceptTerms();
  installLlmPort(fakeLlmPort());
  installEmbeddingPort(fakeEmbeddingPort());
  useSettingsStore.setState({ sidePanelCollapsed: false, chatSidebarCollapsed: false });
});

afterEach(() => {
  cleanup();
  const { activeId } = useTabsStore.getState();
  useTabsStore.setState({ tabs: [{ id: activeId, kind: 'workflow', comfyUrl: '' }] });
  useStorageDialogStore.setState({ isOpen: false });
  useDiagnosticsDialogStore.setState({ isOpen: false });
  useLlmConnectDialogStore.setState({ requested: false, dismissed: false });
});

async function renderWorkflow(): Promise<void> {
  render(<App />);
  act(() => {
    useTabsStore.getState().addTab();
    useDefinitionsStore.of('').setState({ definitions: definitionMap(STEP) });
    useGraphStore.getState().loadWorkflow(chainWorkflow(CARDS));
  });
  await settle();
}

async function renderChat(): Promise<void> {
  useLlmProfilesStore.setState({
    profiles: [profile()],
    checks: { p1: { kind: 'ok', models: [], contexts: {}, details: {}, serverContext: null } },
  });
  setDefaultLlm();
  const entry = loreEntry({ keys: ['城'], content: '北の城' });
  const messages = [
    chatMessage('m0', 'user', ['こんにちは']),
    chatMessage('m1', 'assistant', ['## 見出し\n\n- 一\n- 二\n\n`code`', '別の候補']),
  ];
  useChatStore.setState({
    chats: {
      c1: chat(messages, { lorebooks: [{ id: 'b1', name: '地名', entries: [entry] }] }),
    },
  });
  render(<App />);
  act(() => void useTabsStore.getState().addChatTab('c1'));
  await within(await screen.findByRole('log')).findByText('こんにちは');
  await screen.findByRole('heading', { name: '見出し' });
  await settle();
}

describe('ワークフローのタブ', () => {
  it('始める前の画面', async () => {
    render(<App />);
    await settle();
    expect(await severeViolations()).toEqual([]);
  });

  it.each(PANELS.map(({ value }) => value))('カードの列と、右の列の %s', async (tab) => {
    useSidePanelStore.getState().setTab(tab);
    await renderWorkflow();
    expect(document.querySelectorAll('[data-flow-scroll]')).toHaveLength(1);
    expect(await severeViolations()).toEqual([]);
  });
});

describe('会話のタブ', () => {
  it.each(CHAT_TABS)('会話のログと、右の列の %s', async (tab) => {
    useChatSidePanelStore.getState().setTab(tab);
    await renderChat();
    expect(await severeViolations()).toEqual([]);
  });
});

describe('ダイアログ', () => {
  it.each([
    ['会話などの保存の一覧', () => useStorageDialogStore.getState().open()],
    ['診断ファイル', () => useDiagnosticsDialogStore.getState().open()],
    ['LLM に接続する', () => useLlmConnectDialogStore.getState().open()],
  ])('%s', async (_name, open) => {
    await renderChat();
    act(open);
    await screen.findByRole('dialog', undefined, { timeout: DIALOG_TIMEOUT_MS });
    await settle();
    expect(await severeViolations()).toEqual([]);
  });
});
