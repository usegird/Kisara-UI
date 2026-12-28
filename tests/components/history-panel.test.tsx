// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { HistoryPanel } from '@/components/comfy/queue/HistoryPanel';
import { formatDateTime } from '@/i18n/format';
import { addRuns, EMPTY_RUN_HISTORY } from '@/queue/run-history';
import { useConnectionStore } from '@/store/use-connection-store';
import { useHistoryDetailStore } from '@/store/use-history-detail-store';
import { useRunHistoryStore } from '@/store/use-run-history-store';
import { useSettingsStore } from '@/store/use-settings-store';
import { useTaskDetailStore } from '@/store/use-task-detail-store';
import { useViewerStore } from '@/store/use-viewer-store';

import { definition, definitionMap, widget } from '../helpers/definitions';
import { runSource } from '../helpers/run-history';

const fetchRunHistoryFile = vi.hoisted(() =>
  vi.fn<(baseUrl: string, name: string) => Promise<unknown>>(),
);
vi.mock('@/comfy/run-history', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/comfy/run-history')>()),
  fetchRunHistoryFile,
}));

vi.mock('@/comfy/queue', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/comfy/queue')>()),
  fetchOutputImage: () => Promise.reject(new Error('テストでは取らない')),
}));

const DEFINITIONS = definitionMap(
  definition('Text', [widget('text', 'STRING', { multiline: true })], { outputNode: true }),
);

function sent(text: string): Record<string, unknown> {
  return { nodes: [{ id: 1, type: 'Text', pos: [0, 0], widgets_values: [text] }], links: [] };
}

function showRecords(): void {
  const record = (sources: Parameters<typeof addRuns>[0]['sources']) =>
    addRuns({
      file: EMPTY_RUN_HISTORY,
      sources,
      definitions: DEFINITIONS,
      kinds: { modelNames: new Set(), loraNames: new Set() },
      names: new Map([
        ['a', 'portrait'],
        ['c', 'portrait'],
      ]),
    });
  const cat = {
    ...record([
      runSource('a', 1_000, ['a.png'], sent('cat')),
      runSource('b', 2_000, ['b.png'], sent('cat')),
    ]),
    name: 'cat session',
  };
  const dog = record([runSource('c', 999_000, ['c.png'], sent('dog'))]);
  useRunHistoryStore.of('').setState({
    entries: [
      { name: 'tab-cat.json', modified: 2_000 },
      { name: 'tab-dog.json', modified: 999_000 },
    ],
    files: new Map([
      ['tab-cat.json', cat],
      ['tab-dog.json', dog],
    ]),
    status: 'ready',
  });
  useSettingsStore.setState({ baseUrl: 'http://comfy.test' });
}

beforeEach(() => {
  useConnectionStore.of('').setState({ status: 'connected', socketTimeout: null });
});

afterEach(() => {
  cleanup();
  useConnectionStore.of('').setState({ status: 'disconnected', socketTimeout: null });
  useRunHistoryStore.of('').getState().clear();
  useViewerStore.getState().close();
  useHistoryDetailStore.getState().close();
  useTaskDetailStore.getState().close();
});

describe('履歴のタブ', () => {
  it('セッションごとに 1 枚にし、日付・セッション名か無ければ id・回数とワークフロー名を出す', () => {
    showRecords();
    render(<HistoryPanel />);

    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByText('cat session')).toBeDefined();
    expect(screen.getByText('tab-dog')).toBeDefined();
    expect(screen.getByText(formatDateTime(2_000))).toBeDefined();
    expect(screen.getByText('2 回 / portrait')).toBeDefined();
    expect(screen.getByText('1 回 / portrait')).toBeDefined();
  });

  it('削除のアイコンは確かめてから記録のファイルを消し、開いていた詳細を閉じる', () => {
    const removeSession = vi.fn(() => Promise.resolve());
    showRecords();
    useRunHistoryStore.of('').setState({ removeSession });
    useHistoryDetailStore.getState().open('tab-cat.json');
    render(<HistoryPanel />);

    fireEvent.click(screen.getByRole('button', { name: 'cat session の履歴を消す' }));
    expect(removeSession).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: '削除する' }));

    expect(removeSession).toHaveBeenCalledWith('http://comfy.test', 'tab-cat.json');
    expect(useHistoryDetailStore.getState().key).toBeNull();
  });

  it('削除の確認でやめたら消さない', () => {
    const removeSession = vi.fn(() => Promise.resolve());
    showRecords();
    useRunHistoryStore.of('').setState({ removeSession });
    render(<HistoryPanel />);

    fireEvent.click(screen.getByRole('button', { name: 'tab-dog の履歴を消す' }));
    fireEvent.click(screen.getByRole('button', { name: 'キャンセル' }));

    expect(removeSession).not.toHaveBeenCalled();
  });

  it('記録を書かない設定なら、入れるリンクを出し、押すと入れる', () => {
    useSettingsStore.setState({ recordRunHistory: false });
    render(<HistoryPanel />);

    fireEvent.click(screen.getByRole('button', { name: 'プロンプトの履歴をオンにする' }));

    expect(useSettingsStore.getState().recordRunHistory).toBe(true);
    expect(screen.queryByRole('button', { name: 'プロンプトの履歴をオンにする' })).toBeNull();
    useSettingsStore.setState({ recordRunHistory: false });
  });

  it('カードを押すと履歴の詳細を開き、タスクの詳細は閉じる', () => {
    showRecords();
    useTaskDetailStore.getState().open('x');
    render(<HistoryPanel />);

    fireEvent.click(screen.getByText(formatDateTime(2_000)));

    expect(useHistoryDetailStore.getState().key).not.toBeNull();
    expect(useTaskDetailStore.getState().promptId).toBeNull();
  });

  it('縮小画像を押すと、そのカードの実行の並びでビューワーを開く', () => {
    showRecords();
    render(<HistoryPanel />);

    fireEvent.click(screen.getByRole('button', { name: 'cat session の画像を開く' }));

    const viewer = useViewerStore.getState();
    expect(viewer.mode).toBe('overlay');
    expect(viewer.tasks?.map((task) => task.outputs[0]?.filename)).toEqual(['b.png', 'a.png']);
  });

  it('更新のアイコンで読み直す（接続しているときだけ押せる）', () => {
    const load = vi.fn(() => Promise.resolve());
    showRecords();
    useRunHistoryStore.of('').setState({ load });
    useConnectionStore.of('').setState({ status: 'connected' });
    render(<HistoryPanel />);

    fireEvent.click(screen.getByRole('button', { name: '履歴を再読み込み' }));

    expect(load).toHaveBeenCalledWith('http://comfy.test');
    useConnectionStore.of('').setState({ status: 'disconnected' });
  });

  it('通知を諦めた間は記録のファイルを読まず、張り直したら読む', () => {
    const fetchFiles = vi.fn(() => Promise.resolve());
    const original = useRunHistoryStore.of('').getState().fetchFiles;
    showRecords();
    useRunHistoryStore.of('').setState({ fetchFiles });
    useConnectionStore.of('').setState({ socketTimeout: 'retries' });
    const { unmount } = render(<HistoryPanel />);
    expect(fetchFiles).not.toHaveBeenCalled();

    act(() => useConnectionStore.of('').setState({ socketTimeout: null }));
    expect(fetchFiles).toHaveBeenCalledTimes(1);
    unmount();
    useRunHistoryStore.of('').setState({ fetchFiles: original });
  });

  it('読み直して中身を捨てたら、名前が同じでも出す分を読み直す', () => {
    const fetchFiles = vi.fn(() => Promise.resolve());
    const original = useRunHistoryStore.of('').getState().fetchFiles;
    showRecords();
    useRunHistoryStore.of('').setState({ fetchFiles });
    const { unmount } = render(<HistoryPanel />);
    fetchFiles.mockClear();

    act(() =>
      useRunHistoryStore
        .of('')
        .setState((state) => ({ entries: [...state.entries], files: new Map() })),
    );

    expect(fetchFiles).toHaveBeenCalledWith(
      'http://comfy.test',
      expect.arrayContaining(['tab-cat.json', 'tab-dog.json']),
    );
    unmount();
    useRunHistoryStore.of('').setState({ fetchFiles: original });
  });

  it('記録が 2 つ以上あればつまみ 2 つのスライドバーを出し、両端の間で絞る', () => {
    showRecords();
    render(<HistoryPanel />);

    expect(screen.getAllByRole('listitem')).toHaveLength(2);

    const newest = screen.getByRole('slider', { name: '見る範囲の新しい側' });
    const oldest = screen.getByRole('slider', { name: '見る範囲の古い側' });
    expect(newest.getAttribute('aria-valuenow')).toBe('0');
    expect(oldest.getAttribute('aria-valuenow')).toBe('1');
    expect(oldest.getAttribute('aria-valuetext')).toBe('すべて');

    act(() => useRunHistoryStore.of('').getState().setRange('tab-cat.json', null));
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(newest.getAttribute('aria-valuenow')).toBe('1');

    act(() => useRunHistoryStore.of('').getState().setRange(null, 'tab-dog.json'));
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(oldest.getAttribute('aria-valuenow')).toBe('0');
    expect(oldest.getAttribute('aria-valuetext')).toMatch(/以降$/u);
  });

  it('Enter か虫眼鏡を押したときに、語を含むカードだけを残す。打つだけでは変えない', () => {
    showRecords();
    render(<HistoryPanel />);
    const field = screen.getByRole('searchbox', { name: /履歴を検索/u });

    fireEvent.change(field, { target: { value: 'DOG' } });
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    fireEvent.submit(field);
    expect(screen.queryByText('cat session')).toBeNull();
    expect(screen.getByText('tab-dog')).toBeDefined();

    fireEvent.change(field, { target: { value: 'bird' } });
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: '検索する' }));
    expect(screen.getByText('該当する履歴がありません')).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: '検索をやめる' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });

  it('スライドバーの範囲と検索の語は、両方に合うカードだけを残す', () => {
    showRecords();
    render(<HistoryPanel />);
    const field = screen.getByRole('searchbox');
    const range = (upTo: string | null): void =>
      act(() => useRunHistoryStore.of('').getState().setRange(upTo, null));

    fireEvent.change(field, { target: { value: 'portrait' } });
    fireEvent.submit(field);
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    range('tab-cat.json');
    expect(screen.getAllByRole('listitem')).toHaveLength(1);

    fireEvent.change(field, { target: { value: 'dog' } });
    fireEvent.submit(field);
    expect(screen.queryAllByRole('listitem')).toHaveLength(0);
    range(null);
    expect(screen.getByText('tab-dog')).toBeDefined();
  });

  it('接続していなければ、接続すると出る旨だけを出す', () => {
    useConnectionStore.of('').setState({ status: 'disconnected' });
    render(<HistoryPanel />);

    expect(screen.getByText('接続すると履歴を表示します')).toBeDefined();
  });
});

describe('履歴のカードを少しずつ描く', () => {
  function stubObserver(): { fire: () => void } {
    type Notify = (entries: { isIntersecting: boolean }[]) => void;
    const sentinels: Notify[] = [];
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        readonly #notify: Notify;
        constructor(callback: Notify) {
          this.#notify = callback;
        }
        observe(target: Element): void {
          if (target.tagName === 'LI') sentinels.push(this.#notify);
        }
        disconnect(): void {}
      },
    );
    return {
      fire: () => act(() => sentinels.at(-1)?.([{ isIntersecting: true }])),
    };
  }

  it('画面に入る分（1 回 8 枚）のファイルだけ中身を読み、末尾の目印が見えたら続きを読む', async () => {
    const observer = stubObserver();
    const record = (index: number) =>
      addRuns({
        file: EMPTY_RUN_HISTORY,
        sources: [runSource(`p${String(index)}`, (index + 1) * 1_000, ['a.png'], sent('cat'))],
        definitions: DEFINITIONS,
        kinds: { modelNames: new Set(), loraNames: new Set() },
        names: new Map(),
      });
    fetchRunHistoryFile.mockImplementation((_baseUrl: string, name: string) =>
      Promise.resolve({ kind: 'file', file: record(Number(name.slice(1, -5))) }),
    );
    useSettingsStore.setState({ baseUrl: 'http://comfy.test' });
    useRunHistoryStore.of('').setState({
      entries: Array.from({ length: 12 }, (_, index) => ({
        name: `s${String(index)}.json`,
        modified: (index + 1) * 1_000,
      })),
      status: 'ready',
    });
    const { container } = render(<HistoryPanel />);

    const cards = (): number => container.querySelectorAll('button[data-detail]').length;
    await waitFor(() => expect(cards()).toBe(8));
    expect(fetchRunHistoryFile.mock.calls.map((call) => call[1])).toEqual(
      Array.from({ length: 8 }, (_, index) => `s${String(11 - index)}.json`),
    );
    observer.fire();
    await waitFor(() => expect(cards()).toBe(12));
    expect(fetchRunHistoryFile).toHaveBeenCalledTimes(12);
    vi.unstubAllGlobals();
  });

  it('絞り込むと、まだ描いていない古い記録も 1 回ずつ読んで探す', async () => {
    stubObserver();
    fetchRunHistoryFile.mockClear();
    fetchRunHistoryFile.mockImplementation((_baseUrl: string, name: string) =>
      Promise.resolve({
        kind: 'file',
        file: addRuns({
          file: EMPTY_RUN_HISTORY,
          sources: [runSource('p', 1_000, ['a.png'], sent(name === 's0.json' ? 'oldest' : 'cat'))],
          definitions: DEFINITIONS,
          kinds: { modelNames: new Set(), loraNames: new Set() },
          names: new Map(),
        }),
      }),
    );
    useSettingsStore.setState({ baseUrl: 'http://comfy.test' });
    useRunHistoryStore.of('').setState({
      entries: Array.from({ length: 30 }, (_, index) => ({
        name: `s${String(index)}.json`,
        modified: (index + 1) * 1_000,
      })),
      status: 'ready',
    });
    const { container } = render(<HistoryPanel />);
    const cards = (): number => container.querySelectorAll('button[data-detail]').length;
    await waitFor(() => expect(cards()).toBe(8));

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'oldest' } });
    expect(fetchRunHistoryFile).toHaveBeenCalledTimes(8);
    fireEvent.submit(screen.getByRole('searchbox'));
    expect(screen.getByRole('status').textContent).toBe('検索中…');
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe(''));
    expect(cards()).toBe(1);
    expect(fetchRunHistoryFile).toHaveBeenCalledTimes(30);

    fireEvent.click(screen.getByRole('button', { name: '検索をやめる' }));
    expect(cards()).toBe(8);
    vi.unstubAllGlobals();
  });
});
