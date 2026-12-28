import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ComfyRequestError } from '@/comfy/request-error';
import type { RunHistoryFile } from '@/port/run-history';
import { useDefinitionsStore } from '@/store/use-definitions-store';
import { useRunHistoryStore } from '@/store/use-run-history-store';
import { useSettingsStore } from '@/store/use-settings-store';
import { useTabsStore } from '@/store/use-tabs-store';
import { useTaskLogStore } from '@/store/use-task-log-store';

import { definition, definitionMap, widget } from '../helpers/definitions';

const disk = vi.hoisted(() => new Map<string, unknown>());
const UNREADABLE = 'unreadable';
const saved = vi.hoisted(() => vi.fn());
vi.mock('@/comfy/run-history', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/comfy/run-history')>()),
  fetchRunHistoryFile: (_baseUrl: string, name: string) => {
    const stored = disk.get(name) as RunHistoryFile | typeof UNREADABLE | undefined;
    if (stored === undefined) return Promise.resolve({ kind: 'missing' });
    if (stored === UNREADABLE) return Promise.resolve({ kind: 'unreadable' });
    return Promise.resolve({ kind: 'file', file: stored });
  },
  saveRunHistoryFile: (_baseUrl: string, name: string, file: RunHistoryFile) => {
    saved(name);
    disk.set(name, file);
    return Promise.resolve();
  },
  listRunHistoryFiles: () =>
    Promise.resolve([...disk.keys()].map((name, index) => ({ name, modified: index }))),
}));

vi.mock('@/comfy/user-files', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/comfy/user-files')>()),
  removeUserFile: (_baseUrl: string, _kind: string, path: string) => {
    disk.delete(path);
    return Promise.resolve();
  },
}));

const BASE = 'http://comfy.test';
const T0 = Date.UTC(2026, 0, 1, 8, 59);
const SESSION = 'tab-1';
const FILE = `${SESSION}.json`;

function historyItem(start: number, files: readonly string[], session = 'tab-1'): unknown {
  return {
    prompt: [
      1,
      'id',
      {},
      { kisara: { session }, extra_pnginfo: { workflow: { nodes: [], links: [] } } },
      [],
    ],
    outputs: { '9': { images: files.map((filename) => ({ filename, type: 'output' })) } },
    status: { messages: [['execution_start', { timestamp: start }]] },
  };
}

function runsOf(name = FILE): number {
  return (disk.get(name) as RunHistoryFile | undefined)?.runs.length ?? 0;
}

beforeEach(() => {
  useSettingsStore.setState({ recordRunHistory: true });
  useTabsStore.setState({
    tabs: [{ id: 'w', kind: 'workflow', comfyUrl: '', runSession: 'tab-1' }],
    activeId: 'w',
    pastSessions: [],
  });
});

afterEach(() => {
  disk.clear();
  saved.mockClear();
  useRunHistoryStore.of('').getState().clear();
  useTaskLogStore.of('').setState({ entries: [] });
});

describe('実行の記録を書く', () => {
  it('書けなかった理由は読めなかった理由と分けて持ち、書けたら消す', async () => {
    const store = useRunHistoryStore.of('').getState();
    saved.mockImplementationOnce(() => {
      throw new ComfyRequestError('timeout', BASE);
    });
    await store.ingest(BASE, { a: historyItem(T0, ['a.png']) });
    expect(useRunHistoryStore.of('').getState().writeError).not.toBeNull();
    expect(useRunHistoryStore.of('').getState().error).toBeNull();

    await store.ingest(BASE, { b: historyItem(T0 + 60_000, ['b.png']) });
    expect(useRunHistoryStore.of('').getState().writeError).toBeNull();
  });

  it('このタブのセッションのファイル（セッションの id + .json）に足していく', async () => {
    const store = useRunHistoryStore.of('').getState();
    await store.ingest(BASE, { a: historyItem(T0, ['a.png']) });
    await store.ingest(BASE, { b: historyItem(T0 + 60_000, ['b.png']) });

    expect(runsOf()).toBe(2);
    expect([...disk.keys()]).toEqual([FILE]);
  });

  it('既にあるファイルは、最初に書く前に読んで続きから足す（読み込み直したタブ）', async () => {
    await useRunHistoryStore.of('').getState().ingest(BASE, { a: historyItem(T0, ['a.png']) });
    const before = disk.get(FILE);
    useRunHistoryStore.of('').getState().clear();
    disk.set(FILE, before);
    await useRunHistoryStore.of('').getState().ingest(BASE, { b: historyItem(T0 + 1_000, ['b.png']) });

    expect(runsOf()).toBe(2);
  });

  it('新しい出力が無ければ読みにも書きにも行かない', async () => {
    const raw = { a: historyItem(T0, ['a.png']) };
    await useRunHistoryStore.of('').getState().ingest(BASE, raw);
    await useRunHistoryStore.of('').getState().ingest(BASE, raw);

    expect(saved).toHaveBeenCalledTimes(1);
  });

  it('送ったときに控えたワークフロー名を付ける', async () => {
    useTaskLogStore.of('').getState().recordSubmitted('a', { name: 'portrait', labels: {}, notes: [] });
    await useRunHistoryStore.of('').getState().ingest(BASE, { a: historyItem(T0, ['a.png']) });

    const file = disk.get(FILE) as RunHistoryFile | undefined;
    expect(Object.values(file?.workflows ?? {})[0]?.name).toBe('portrait');
  });

  it('保存していない実行（temp だけ）も残す', async () => {
    const raw = {
      a: {
        prompt: [1, 'a', {}, { kisara: { session: 'tab-1' } }, []],
        outputs: { '9': { images: [{ filename: 'p.png', type: 'temp' }] } },
        status: { messages: [['execution_start', { timestamp: T0 }]] },
      },
    };
    await useRunHistoryStore.of('').getState().ingest(BASE, raw);

    expect(runsOf()).toBe(1);
  });

  it('この画面から送った実行は、/history ではなく送った Workflow JSON で記録する', async () => {
    useDefinitionsStore.of('').setState({
      definitions: definitionMap(definition('Sent', [widget('seed', 'INT')], { outputNode: true })),
    });
    const sentNode = { id: 5, type: 'Sent', pos: [0, 0], widgets_values: [7, 'fixed'] };
    useRunHistoryStore.of('').getState().rememberSent('a', { nodes: [sentNode], links: [] });
    await useRunHistoryStore.of('').getState().ingest(BASE, { a: historyItem(T0, ['a.png']) });

    const file = disk.get(FILE) as RunHistoryFile | undefined;
    const seeds = Object.values(file?.workflows ?? {}).map((entry) => entry.seeds);
    expect(seeds).toEqual([[['5', 'seed']]]);
    useDefinitionsStore.of('').setState({ definitions: new Map() });
  });

  it('形の違う自分のファイルには書かない（上書きして消さない）', async () => {
    disk.set(FILE, UNREADABLE);
    await useRunHistoryStore
      .of('').getState()
      .ingest(BASE, { a: historyItem(T0, ['a.png']) })
      .catch(() => {});

    expect(saved).not.toHaveBeenCalled();
    expect(disk.get(FILE)).toBe(UNREADABLE);
  });

  it('ほかのセッションで送った実行は、送った物を控えていても書かない', async () => {
    useRunHistoryStore.of('').getState().rememberSent('x', { nodes: [], links: [] });
    await useRunHistoryStore.of('').getState().ingest(BASE, { x: historyItem(T0, ['x.png'], 'tab-2') });

    expect(saved).not.toHaveBeenCalled();
  });

  it('記録を書かない設定なら書かない', async () => {
    useSettingsStore.setState({ recordRunHistory: false });
    await useRunHistoryStore.of('').getState().ingest(BASE, { a: historyItem(T0, ['a.png']) });

    expect(saved).not.toHaveBeenCalled();
  });
});

describe('セッション名', () => {
  it('今のセッションの記録のファイルに書き、読み直すと出す。空にすると外す', async () => {
    const store = useRunHistoryStore.of('').getState();
    await store.ingest(BASE, { a: historyItem(T0, ['a.png']) });
    await store.setSessionName(BASE, SESSION, '  morning batch ');

    expect((disk.get(FILE) as RunHistoryFile | undefined)?.name).toBe('morning batch');
    expect(runsOf()).toBe(1);

    useRunHistoryStore.of('').getState().clear();
    await useRunHistoryStore.of('').getState().loadSession(BASE, SESSION);
    expect(sessionNameOf(SESSION)).toBe('morning batch');

    await useRunHistoryStore.of('').getState().setSessionName(BASE, SESSION, '');
    expect((disk.get(FILE) as RunHistoryFile | undefined)?.name).toBeUndefined();
  });

  it('記録を書かない設定なら名前も書かない', async () => {
    useSettingsStore.setState({ recordRunHistory: false });
    await useRunHistoryStore.of('').getState().setSessionName(BASE, SESSION, 'x');

    expect(saved).not.toHaveBeenCalled();
  });
});

describe('履歴の画面からの書き直しと削除', () => {
  it('ほかのセッションの記録も、読み直してから名前だけを書き直す', async () => {
    await useRunHistoryStore.of('').getState().ingest(BASE, { a: historyItem(T0, ['a.png']) });
    disk.set('other.json', disk.get(FILE));
    await useRunHistoryStore.of('').getState().load(BASE);
    await useRunHistoryStore.of('').getState().fetchFiles(BASE, ['other.json']);

    await useRunHistoryStore.of('').getState().renameSession(BASE, 'other.json', ' night ');

    const file = disk.get('other.json') as RunHistoryFile | undefined;
    expect(file?.name).toBe('night');
    expect(file?.runs).toHaveLength(1);
    expect(useRunHistoryStore.of('').getState().files.get('other.json')?.name).toBe('night');
    expect(sessionNameOf(SESSION)).toBe('');
  });

  it('今のセッションの名前を書き直すと、セッションの帯の名前も変わる', async () => {
    await useRunHistoryStore.of('').getState().ingest(BASE, { a: historyItem(T0, ['a.png']) });
    await useRunHistoryStore.of('').getState().renameSession(BASE, FILE, 'cats');

    expect((disk.get(FILE) as RunHistoryFile | undefined)?.name).toBe('cats');
    expect(sessionNameOf(SESSION)).toBe('cats');
  });

  it('今のセッションの記録を消すと、次はその後の実行だけで作り直す', async () => {
    const store = useRunHistoryStore.of('').getState();
    await store.ingest(BASE, { a: historyItem(T0, ['a.png']) });
    await store.load(BASE);

    await store.removeSession(BASE, FILE);
    expect(disk.has(FILE)).toBe(false);
    expect(useRunHistoryStore.of('').getState().entries).toHaveLength(0);

    await store.ingest(BASE, { b: historyItem(T0 + 1_000, ['b.png']) });
    expect(runsOf()).toBe(1);
  });
});

describe('実行の記録を読む', () => {
  it('読み直すのは一覧だけで、中身は求められた分だけ読む', async () => {
    const store = useRunHistoryStore.of('').getState();
    await store.ingest(BASE, { a: historyItem(T0, ['a.png']) });
    await store.load(BASE);

    expect(useRunHistoryStore.of('').getState().entries.map((entry) => entry.name)).toEqual([FILE]);
    expect(useRunHistoryStore.of('').getState().files.size).toBe(0);
    await store.fetchFiles(BASE, [FILE]);
    expect(useRunHistoryStore.of('').getState().files.get(FILE)?.runs).toHaveLength(1);
  });

  it('書き足しても表示には足さず、読み直したときに出す', async () => {
    const store = useRunHistoryStore.of('').getState();
    await store.ingest(BASE, { a: historyItem(T0, ['a.png']) });
    await store.load(BASE);
    await store.fetchFiles(BASE, [FILE]);
    await store.ingest(BASE, { b: historyItem(T0 + 1_000, ['b.png']) });

    const shown = (): number => useRunHistoryStore.of('').getState().files.get(FILE)?.runs.length ?? 0;
    expect(shown()).toBe(1);
    await store.load(BASE);
    await store.fetchFiles(BASE, [FILE]);
    expect(shown()).toBe(2);
  });

  it('形の違うファイル（前の版など）は知らせずに外し、読めた分は出す', async () => {
    const store = useRunHistoryStore.of('').getState();
    await store.ingest(BASE, { a: historyItem(T0, ['a.png']) });
    disk.set('old.json', UNREADABLE);
    await store.load(BASE);
    await store.fetchFiles(BASE, [FILE, 'old.json']);

    const state = useRunHistoryStore.of('').getState();
    expect([...state.files.keys()]).toEqual([FILE]);
    expect(state.error).toBeNull();
  });
});

function sessionNameOf(session: string): string {
  return useRunHistoryStore.of('').getState().sessionNames.get(session) ?? '';
}
