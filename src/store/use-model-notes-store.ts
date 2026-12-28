import { createStore } from 'zustand';

import { jsonEditsFilePath, notesFilePath } from '@/graph/kisara-files';
import type { ModelJsonEdits, ModelJsonSource } from '@/graph/model-json-edits';
import { t } from '@/i18n';
import { createBaseUrlActions } from '@/store/kit/base-url-resource';
import { registerListRetry } from '@/store/kit/list-retry';
import { createTargetScoped } from '@/store/kit/target-scoped';
import { comfyPort } from '@/store/ports/comfy-port';

type ModelNotesRouteStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface ModelNotesStoreState {
  readonly status: ModelNotesRouteStatus;
  readonly baseUrl: string;
  readonly error: string | null;
  readonly pysssss: boolean;
  readonly saved: ReadonlySet<string> | null;
  readonly ensure: (baseUrl: string) => Promise<void>;
  readonly refresh: (baseUrl: string) => Promise<void>;
  readonly invalidate: () => void;
  readonly read: (baseUrl: string, folder: string, filename: string) => Promise<string | null>;
  readonly save: (
    baseUrl: string,
    folder: string,
    filename: string,
    note: { readonly text: string; readonly shown: string | null },
  ) => Promise<void>;
  readonly readJson: (
    baseUrl: string,
    folder: string,
    filename: string,
  ) => Promise<ModelJsonSource>;
  readonly saveJsonEdits: (
    baseUrl: string,
    folder: string,
    filename: string,
    change: (latest: ModelJsonEdits) => ModelJsonEdits,
  ) => Promise<ModelJsonEdits>;
}

const NO_EDITS: ModelJsonEdits = new Map();

const NO_NOTES: ReadonlySet<string> = new Set();

export const useModelNotesStore = createTargetScoped(() =>
  createStore<ModelNotesStoreState>()((set, get) => {
    async function fetchRoutes(baseUrl: string): Promise<Partial<ModelNotesStoreState>> {
      const { models } = comfyPort();
      const [route, list] = await Promise.allSettled([
        models.hasNotesRoute(baseUrl, {}),
        models.listNotes(baseUrl, {}),
      ]);
      if (route.status === 'rejected' && list.status === 'rejected') throw route.reason;
      return {
        status: 'ready',
        pysssss: route.status === 'fulfilled' && route.value,
        saved: list.status === 'fulfilled' ? list.value : null,
      };
    }

    return {
      status: 'idle',
      baseUrl: '',
      error: null,
      pysssss: false,
      saved: NO_NOTES,
      ...createBaseUrlActions(set, get, fetchRoutes, { pysssss: false, saved: NO_NOTES }),
      read: async (baseUrl, folder, filename) => {
        const { models } = comfyPort();
        const state = get();
        if (mayHave(state.saved, notesFilePath(folder, filename))) {
          const saved = await models.fetchNotes(baseUrl, folder, filename);
          if (saved !== null && saved.trim().length > 0) return saved;
        }
        if (state.pysssss) return models.fetchPysssssNotes(baseUrl, folder, filename);
        return null;
      },
      save: async (baseUrl, folder, filename, { text, shown }) => {
        const { models } = comfyPort();
        const latest = await models.fetchNotes(baseUrl, folder, filename);
        if (latest !== null && latest.trim().length > 0 && latest !== shown) {
          set((state) => ({ saved: withSaved(state.saved, notesFilePath(folder, filename)) }));
          throw new Error(t('modelPicker.info.notesChanged'));
        }
        await models.saveNotes(baseUrl, { folder, filename, text });
        if (get().baseUrl !== baseUrl) return;
        set((state) => ({ saved: withSaved(state.saved, notesFilePath(folder, filename)) }));
      },
      readJson: async (baseUrl, folder, filename) => {
        const { models } = comfyPort();
        const state = get();
        const [original, edits] = await Promise.all([
          state.pysssss ? models.fetchModelJson(baseUrl, folder, filename) : null,
          mayHave(state.saved, jsonEditsFilePath(folder, filename))
            ? models.fetchJsonEdits(baseUrl, folder, filename)
            : NO_EDITS,
        ]);
        return { original, edits };
      },
      saveJsonEdits: async (baseUrl, folder, filename, change) => {
        const { models } = comfyPort();
        const edits = change(await models.fetchJsonEdits(baseUrl, folder, filename));
        await models.saveJsonEdits(baseUrl, { folder, filename, edits });
        if (get().baseUrl === baseUrl) {
          set((state) => ({ saved: withSaved(state.saved, jsonEditsFilePath(folder, filename)) }));
        }
        return edits;
      },
    };
  }),
);

registerListRetry('notes', (baseUrl) => {
  const notes = useModelNotesStore.of(baseUrl).getState();
  const partial = notes.status === 'ready' && (!notes.pysssss || notes.saved === null);
  const missing = notes.status === 'error' || partial;
  if (notes.baseUrl === baseUrl && missing) void notes.refresh(baseUrl);
});

function mayHave(saved: ReadonlySet<string> | null, path: string): boolean {
  return saved === null || saved.has(path);
}

function withSaved(saved: ReadonlySet<string> | null, path: string): ReadonlySet<string> | null {
  return saved === null ? null : new Set(saved).add(path);
}
