import { createStore } from 'zustand';

import { styleFilePath } from '@/graph/kisara-files';
import {
  EMPTY_STYLE_TABLE,
  mergeStyles,
  removeStyle,
  savedStyleName,
  serializeStyleFile,
  styleKey,
  upsertStyle,
  type SavedStyle,
  type Style,
  type StyleTable,
  type StyleWriteError,
} from '@/graph/styles';
import { t } from '@/i18n';
import { isRecord } from '@/lib/guards';
import { hostKeyOf } from '@/lib/remote-host';
import type { AssetsPort } from '@/port/comfy-port';
import { formatComfyFailure } from '@/queue/comfy-failure-text';
import { registerListRetry } from '@/store/kit/list-retry';
import { registerTabScoped } from '@/store/kit/tab-scoped';
import { createTargetScoped } from '@/store/kit/target-scoped';
import { comfyPort } from '@/store/ports/comfy-port';

type StylesStatus = 'idle' | 'loading' | 'ready' | 'saving' | 'error';

export const STYLE_EDITOR_DIALOG = 'style-editor';

export type StyleSaveFailure = StyleWriteError | 'not-loaded';

interface StylesState {
  readonly status: StylesStatus;
  readonly table: StyleTable;
  readonly loadedFrom: string | null;
  readonly tableHost: string | null;
  readonly error: string | null;
  readonly unreadable: ReadonlySet<string>;
  readonly editing: {
    readonly name: string | null;
    readonly prompt?: string;
    readonly draft?: Style;
  } | null;
  readonly load: (baseUrl: string) => Promise<void>;
  readonly refresh: (baseUrl: string) => Promise<void>;
  readonly save: (
    baseUrl: string,
    original: string | null,
    style: Style,
  ) => Promise<StyleSaveFailure | null>;
  readonly remove: (baseUrl: string, name: string) => Promise<void>;
  readonly invalidate: () => void;
  readonly openEditor: (name: string | null, prompt?: string) => void;
  readonly closeEditor: () => void;
  readonly requestNewStyle: (prompt: string) => void;
  readonly newStyleRequest: string | null;
  readonly clearNewStyleRequest: () => void;
  readonly closeRequested: boolean;
  readonly requestCloseEditor: () => void;
  readonly clearCloseRequest: () => void;
}

export interface StylesDeps {
  readonly fetchTable: AssetsPort['fetchStyleTable'];
  readonly fetchSaved: AssetsPort['fetchSavedStyles'];
  readonly fetchSavedOne: AssetsPort['fetchSavedStyle'];
  readonly saveStyle: AssetsPort['saveStyle'];
}

function message(error: unknown): string {
  return formatComfyFailure(error);
}

const UNREADABLE_CONTENT = '\u0000unreadable';

const INITIAL_STYLES = {
  status: 'idle',
  table: EMPTY_STYLE_TABLE,
  loadedFrom: null,
  tableHost: null,
  error: null,
  unreadable: new Set<string>(),
  editing: null,
} as const satisfies Partial<StylesState>;

export function createStylesStore(deps: StylesDeps) {
  return createStore<StylesState>()((set, get) => {
    let generation = 0;
    let asRead: ReadonlyMap<string, string> = new Map();

    async function load(baseUrl: string): Promise<void> {
      if (baseUrl.length === 0) return;
      const current = ++generation;
      set({ ...heldTableFor(get().tableHost, baseUrl), status: 'loading', error: null });
      try {
        const [csv, saved] = await Promise.all([
          deps.fetchTable(baseUrl, {}),
          deps.fetchSaved(baseUrl, {}),
        ]);
        if (current !== generation) return;
        asRead = new Map(saved.entries.map((entry) => [pathOf(entry), serializeStyleFile(entry)]));
        set(loadedState(mergeStyles(csv, saved.entries), baseUrl, saved.unreadable));
      } catch (error) {
        if (current !== generation) return;
        set({ status: 'error', loadedFrom: null, error: message(error) });
      }
    }

    async function write(
      baseUrl: string,
      entries: readonly SavedStyle[],
      table: StyleTable,
    ): Promise<void> {
      const current = generation;
      const blocked = unreadableNameOf(entries, get().unreadable);
      if (blocked !== null) return set({ error: t('styles.unreadable', { name: blocked }) });
      set({ status: 'saving', error: null });

      try {
        const changed = await isChangedOnServer(deps, baseUrl, entries, asRead);
        if (current !== generation) return;
        if (changed) return set({ status: 'ready', error: t('styles.changed') });
        for (const entry of entries) asRead = await writeStyle(deps, baseUrl, entry, asRead);
        if (current !== generation) return;
        set({ status: 'ready', table, error: null });
      } catch (error) {
        if (current !== generation) return;
        set({ status: 'ready', error: message(error) });
      }
    }

    return {
      ...INITIAL_STYLES,

      load: (baseUrl) => (get().status === 'idle' ? load(baseUrl) : Promise.resolve()),
      refresh: load,

      async save(baseUrl, original, style) {
        if (get().loadedFrom !== baseUrl) return 'not-loaded';
        const result = upsertStyle(get().table, original, style);
        if (result.table === null || result.style === null) return result.error;

        await write(baseUrl, savedEntriesOf(original, result.style), result.table);
        return null;
      },

      async remove(baseUrl, name) {
        if (get().loadedFrom !== baseUrl) return;
        await write(baseUrl, [{ deleted: true, name }], removeStyle(get().table, name));
      },

      invalidate: () => {
        generation++;
        set({ status: 'idle', loadedFrom: null });
      },

      openEditor: (name, prompt) =>
        set({ editing: prompt === undefined ? { name } : { name, prompt } }),
      requestNewStyle: (prompt) =>
        set((state) =>
          state.editing === null
            ? { editing: { name: null, prompt }, newStyleRequest: null }
            : { newStyleRequest: prompt },
        ),
      newStyleRequest: null,
      clearNewStyleRequest: () => set({ newStyleRequest: null }),
      closeEditor: () => set({ editing: null, closeRequested: false, newStyleRequest: null }),
      closeRequested: false,
      requestCloseEditor: () => set({ closeRequested: true }),
      clearCloseRequest: () => set({ closeRequested: false }),
    };
  });
}

function savedEntriesOf(original: string | null, style: Style): SavedStyle[] {
  const entries: SavedStyle[] = [{ deleted: false, style }];
  if (original !== null && styleKey(original) !== styleKey(style.name)) {
    entries.push({ deleted: true, name: original });
  }
  return entries;
}

export const useStylesStore = createTargetScoped(() =>
  createStylesStore({
    fetchTable: (baseUrl, options) => comfyPort().assets.fetchStyleTable(baseUrl, options),
    fetchSaved: (baseUrl, options) => comfyPort().assets.fetchSavedStyles(baseUrl, options),
    fetchSavedOne: (baseUrl, name, options) =>
      comfyPort().assets.fetchSavedStyle(baseUrl, name, options),
    saveStyle: (baseUrl, entry, options) => comfyPort().assets.saveStyle(baseUrl, entry, options),
  }),
);

registerListRetry('styles', (baseUrl) => {
  const styles = useStylesStore.of(baseUrl).getState();
  if (styles.status === 'error') void styles.refresh(baseUrl);
});

let liveDraft: Style | null = null;

function isStyle(value: unknown): value is Style {
  return (
    isRecord(value) &&
    typeof value.name === 'string' &&
    typeof value.prompt === 'string' &&
    typeof value.negative === 'string' &&
    isRecord(value.other)
  );
}

export function reportStyleDraft(draft: Style | null): void {
  liveDraft = draft;
}

registerTabScoped('styleEditor', {
  capture: (url) => {
    const { editing } = useStylesStore.of(url).getState();
    if (editing === null) return undefined;
    return liveDraft === null ? editing : { ...editing, draft: liveDraft };
  },
  restore: (saved, url) => {
    const store = useStylesStore.of(url);
    if (isRecord(saved) && (typeof saved.name === 'string' || saved.name === null)) {
      const { name, prompt, draft } = saved;
      const editing = {
        name,
        ...(typeof prompt === 'string' ? { prompt } : {}),
        ...(isStyle(draft) ? { draft } : {}),
      };
      store.setState({ editing, closeRequested: false });
    } else if (store.getState().editing !== null) {
      store.setState({ editing: null, closeRequested: false, newStyleRequest: null });
    }
  },
});

function heldTableFor(
  tableHost: string | null,
  baseUrl: string,
): { readonly table?: StyleTable; readonly tableHost?: null } {
  return tableHost === hostKeyOf(baseUrl) ? {} : { table: EMPTY_STYLE_TABLE, tableHost: null };
}

function loadedState(
  table: StyleTable,
  baseUrl: string,
  unreadable: readonly string[],
): Partial<StylesState> {
  return {
    status: 'ready',
    table,
    tableHost: hostKeyOf(baseUrl),
    loadedFrom: baseUrl,
    error: null,
    unreadable: new Set(unreadable),
  };
}

function unreadableNameOf(
  entries: readonly SavedStyle[],
  unreadable: ReadonlySet<string>,
): string | null {
  const entry = entries.find((item) => unreadable.has(styleFilePath(savedStyleName(item))));
  return entry === undefined ? null : savedStyleName(entry);
}

async function isChangedOnServer(
  deps: StylesDeps,
  baseUrl: string,
  entries: readonly SavedStyle[],
  asRead: ReadonlyMap<string, string>,
): Promise<boolean> {
  const latest = await Promise.all(
    entries.map((entry) => deps.fetchSavedOne(baseUrl, savedStyleName(entry), {})),
  );
  return entries.some((entry, index) => contentOf(latest[index]) !== asRead.get(pathOf(entry)));
}

async function writeStyle(
  deps: StylesDeps,
  baseUrl: string,
  entry: SavedStyle,
  asRead: ReadonlyMap<string, string>,
): Promise<ReadonlyMap<string, string>> {
  await deps.saveStyle(baseUrl, entry, {});
  return new Map(asRead).set(pathOf(entry), serializeStyleFile(entry));
}

function pathOf(entry: SavedStyle): string {
  return styleFilePath(savedStyleName(entry));
}

function contentOf(latest: SavedStyle | 'unreadable' | null | undefined): string | undefined {
  if (latest === null || latest === undefined) return undefined;
  return latest === 'unreadable' ? UNREADABLE_CONTENT : serializeStyleFile(latest);
}
