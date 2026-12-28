import type { StateCreator } from 'zustand';

import {
  ownFile,
  queueWrite,
  rememberName,
  rememberSentWorkflow,
  saveOwn,
  writeRuns,
} from '@/store/slices/run-history-kit';
import type { RunHistoryState } from '@/store/use-run-history-store';
import { useSettingsStore } from '@/store/use-settings-store';

type RunHistorySessionActions = Pick<
  RunHistoryState,
  'setRange' | 'rememberSent' | 'ingest' | 'loadSession' | 'setSessionName'
>;

export const createRunHistorySessionSlice: StateCreator<
  RunHistoryState,
  [],
  [],
  RunHistorySessionActions
> = (set, get) => ({
  setRange: (upTo, from) => set({ upTo, from }),

  rememberSent: (promptId, workflow) => {
    if (!useSettingsStore.getState().recordRunHistory) return;
    rememberSentWorkflow(promptId, workflow);
  },

  ingest: (baseUrl, raw) => {
    if (baseUrl.length === 0 || !useSettingsStore.getState().recordRunHistory) {
      return Promise.resolve();
    }
    return queueWrite(set, () => writeRuns(baseUrl, raw));
  },

  loadSession: (baseUrl, session) => {
    if (baseUrl.length === 0) return Promise.resolve();
    return queueWrite(set, async () => {
      const file = await ownFile(baseUrl, session);
      rememberName({ set, get }, session, file.name ?? '');
    });
  },

  setSessionName: (baseUrl, session, name) => {
    if (baseUrl.length === 0) return Promise.resolve();
    if (!useSettingsStore.getState().recordRunHistory) return Promise.resolve();
    const trimmed = name.trim();
    return queueWrite(set, async () => {
      const file = await ownFile(baseUrl, session);
      if ((file.name ?? '') === trimmed) return;
      await saveOwn(baseUrl, session, {
        ...file,
        name: trimmed.length === 0 ? undefined : trimmed,
      });
      rememberName({ set, get }, session, trimmed);
    });
  },
});
