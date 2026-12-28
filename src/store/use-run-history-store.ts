import { createStore } from 'zustand';

import type { RunHistoryEntry, RunHistoryFile } from '@/port/run-history';
import { createTargetScoped } from '@/store/kit/target-scoped';
import { createRunHistoryEditSlice } from '@/store/slices/run-history-edits';
import { createRunHistoryFileSlice } from '@/store/slices/run-history-files';
import { createRunHistorySessionSlice } from '@/store/slices/run-history-sessions';

type RunHistoryStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface RunHistoryState {
  readonly entries: readonly RunHistoryEntry[];
  readonly files: ReadonlyMap<string, RunHistoryFile>;
  readonly status: RunHistoryStatus;
  readonly error: string | null;
  readonly writeError: string | null;
  readonly ingest: (baseUrl: string, raw: unknown) => Promise<void>;
  readonly load: (baseUrl: string) => Promise<void>;
  readonly fetchFiles: (baseUrl: string, names: readonly string[]) => Promise<void>;
  readonly clear: () => void;
  readonly rememberSent: (promptId: string, workflow: unknown) => void;
  readonly upTo: string | null;
  readonly from: string | null;
  readonly query: string;
  readonly setQuery: (query: string) => void;
  readonly fetching: number;
  readonly setRange: (upTo: string | null, from: string | null) => void;
  readonly sessionNames: ReadonlyMap<string, string>;
  readonly loadSession: (baseUrl: string, session: string) => Promise<void>;
  readonly setSessionName: (baseUrl: string, session: string, name: string) => Promise<void>;
  readonly renameSession: (baseUrl: string, fileName: string, name: string) => Promise<void>;
  readonly removeSession: (baseUrl: string, fileName: string) => Promise<void>;
}

export const useRunHistoryStore = createTargetScoped(() =>
  createStore<RunHistoryState>()((...store) => ({
    entries: [],
    files: new Map(),
    status: 'idle',
    error: null,
    writeError: null,
    upTo: null,
    from: null,
    query: '',
    setQuery: (query) => store[0]({ query }),
    fetching: 0,
    sessionNames: new Map(),
    ...createRunHistorySessionSlice(...store),
    ...createRunHistoryFileSlice(...store),
    ...createRunHistoryEditSlice(...store),
  })),
);
