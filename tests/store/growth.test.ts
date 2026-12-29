import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createHttpPort } from '@/comfy/http-port';
import { blobUrl } from '@/lib/blob-url';
import { MEGABYTE } from '@/lib/file-size';
import type { HistoryEntry } from '@/port/history';
import { startChatPersist } from '@/store/persist/chat-persist';
import {
  createMemoryChatTables,
  installBrowserChatTables,
  memoryTable,
} from '@/store/persist/chat-repo';
import { installComfyPort } from '@/store/ports/comfy-port';
import { installEmbeddingPort } from '@/store/ports/embedding-port';
import { installLlmPort } from '@/store/ports/llm-port';
import { useChatStore } from '@/store/use-chat-store';
import { useConnectionStore } from '@/store/use-connection-store';
import { useExecutionStore } from '@/store/use-execution-store';
import { useImageTabsStore } from '@/store/use-image-tabs-store';
import { useLlmProfilesStore } from '@/store/use-llm-profiles-store';
import { useOutputImagesStore } from '@/store/use-output-images-store';
import { useQueueStore } from '@/store/use-queue-store';
import { useSemanticStore } from '@/store/use-semantic-store';
import { useSettingsStore } from '@/store/use-settings-store';
import { useTabsStore } from '@/store/use-tabs-store';
import { useTaskLogStore } from '@/store/use-task-log-store';
import { writeChecked } from '@/store/use-write-conflicts-store';

import { installComfySim, type ComfySim } from '../helpers/comfy-sim';
import { fakeEmbeddingPort } from '../helpers/embedding';
import { growingAfter } from '../helpers/growth';
import {
  chatMessage,
  fakeLlmPort,
  loreEntry,
  profile,
  setDefaultLlm,
  type FakeLlmPort,
} from '../helpers/llm';
import { historyEntry, outputFile } from '../helpers/queue';

const BASE_URL = 'http://comfy.test';
const IMAGE_BYTES = 8 * MEGABYTE;
const BROWSER_STORAGE = 'src/store/persist/key-value-table.ts';
const HISTORY_SIZE = 20;

let sim: ComfySim;
let llm: FakeLlmPort;
let history: HistoryEntry[] = [];
const realUrl = {
  createObjectURL: URL.createObjectURL.bind(URL),
  revokeObjectURL: URL.revokeObjectURL.bind(URL),
};

const settle = () => vi.advanceTimersByTimeAsync(1_000);

beforeEach(async () => {
  vi.useFakeTimers();
  sim = installComfySim();
  let made = 0;
  URL.createObjectURL = () => `blob:${String((made += 1))}`;
  URL.revokeObjectURL = () => undefined;
  installBrowserChatTables(createMemoryChatTables());
  useConnectionStore.of(BASE_URL).setState({ status: 'connected' });
  const port = createHttpPort();
  const image = Object.defineProperty(new Blob(['x']), 'size', { value: IMAGE_BYTES });
  installComfyPort({
    ...port,
    queue: {
      ...port.queue,
      fetchHistory: () =>
        Promise.resolve({
          entries: history,
          raw: Object.fromEntries(
            history.map((e) => [e.promptId, { prompt: [1, e.promptId, {}] }]),
          ),
        }),
      fetchOutputImage: () => Promise.resolve({ blob: image, modifiedAt: null }),
    },
  });
  llm = fakeLlmPort();
  installLlmPort(llm);
  useLlmProfilesStore.setState({ profiles: [profile()] });
  setDefaultLlm();
  await settle();
});

afterEach(() => {
  sim.restore();
  history = [];
  installBrowserChatTables(null);
  Object.assign(URL, realUrl);
  vi.clearAllTimers();
  vi.useRealTimers();
});

describe('繰り返しても溜まらない', () => {
  it('実行して、結果の画像を出す', async () => {
    const grown = await growingAfter(async (index) => {
      const promptId = `p${String(index)}`;
      const file = outputFile(`${promptId}.png`);
      const execution = useExecutionStore.of(BASE_URL).getState();
      useTaskLogStore
        .of(BASE_URL)
        .getState()
        .recordSubmitted(promptId, { name: 'w', labels: {}, notes: [] });
      execution.start(promptId, ['1'], 'tab');
      execution.applyEvent({ type: 'execution_start', promptId });
      execution.applyEvent({ type: 'executing', promptId, node: '1', displayNode: null });
      execution.applyEvent({ type: 'executed', promptId, node: '1', files: [file] });
      execution.applyEvent({ type: 'execution_success', promptId });
      const times = { startedAt: index, finishedAt: index + 1, outputs: [file] };
      history = [...history, historyEntry(promptId, index, times)].slice(-HISTORY_SIZE);
      await useQueueStore.of(BASE_URL).getState().refresh(BASE_URL);
      void useOutputImagesStore.getState().ensure(BASE_URL, file, { order: index });
      await settle();
    });
    expect(grown).toEqual(['src/store/use-output-images-store.ts images']);
  });

  it('会話のタブを開いて送り、閉じる', async () => {
    const stop = startChatPersist();
    const grown = await growingAfter(async (index) => {
      const tabId = useTabsStore.getState().addChatTab();
      const chatId = useTabsStore.getState().tabs.find((tab) => tab.id === tabId)?.chatId ?? '';
      useChatStore.getState().setDraft(chatId, `q${String(index)}`);
      useChatStore.getState().send(chatId);
      await settle();
      llm.emit({ kind: 'delta', content: 'a', reasoning: '' });
      llm.finish();
      await settle();
      expect(useChatStore.getState().chats[chatId]?.messages).toHaveLength(2);
      useTabsStore.getState().closeTab(tabId);
      await settle();
    });
    stop();
    expect(grown).toEqual([
      'src/store/persist/chat-persist.ts',
      BROWSER_STORAGE,
      'src/store/use-response-stats-store.ts stats',
      'src/store/use-sent-requests-store.ts byKey',
    ]);
  });

  it('ワークフローと画像のタブを開いて閉じる', async () => {
    const grown = await growingAfter(async () => {
      const workflowTab = useTabsStore.getState().addTab();
      const imageTab = useTabsStore.getState().addTab();
      const url = URL.createObjectURL(new Blob(['x']));
      useImageTabsStore.getState().put(imageTab, { url, texts: [] });
      await settle();
      useTabsStore.getState().closeTab(imageTab);
      useTabsStore.getState().closeTab(workflowTab);
      await settle();
    });
    expect(grown).toEqual(['src/store/slices/tabs-kit.ts']);
  });

  it('保存した持ち物を足し、画像を差し替える', async () => {
    const table = memoryTable();
    const grown = await growingAfter(async (index) => {
      const id = `item${String(index)}`;
      const write = { scope: 'preset', id, name: id, table, expected: null, value: { id } };
      await writeChecked({ ...write, latest: () => ({ id }) });
      blobUrl(new Blob([id]));
      await settle();
    });
    expect(grown).toEqual([
      BROWSER_STORAGE,
      'src/store/use-write-conflicts-store.ts',
    ]);
  });

  it('意味検索を使いながら、辞書の文を直す', async () => {
    installEmbeddingPort(fakeEmbeddingPort());
    useSettingsStore.setState({ loreSemantic: true });
    await useSemanticStore.getState().load();
    expect(useSemanticStore.getState().status).toBe('ready');
    const talk = [chatMessage('m1', 'user', ['hello'])];
    const grown = await growingAfter(async (index) => {
      const entries = Array.from({ length: 5 }, (_, at) =>
        loreEntry({ semantic: true, content: `The gate ${String(index)}-${String(at)}` }),
      );
      useSemanticStore.getState().preview('c1', [{ id: 'book', entries }], talk, '');
      await settle();
    });
    await useSemanticStore.getState().disable();
    useSettingsStore.setState({ loreSemantic: false });
    expect(grown).toEqual([]);
  });
});
