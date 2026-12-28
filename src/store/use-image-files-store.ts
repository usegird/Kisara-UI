import { createStore, type StoreApi } from 'zustand';

import {
  catalogKeyOf,
  isSameCatalog,
  mergeCatalogs,
  withGone,
  withInputs,
  withModifiedAt,
  withoutSession,
  withRuns,
  withUpload,
  type CatalogChange,
  type FinishedRun,
  type ImageCatalog,
} from '@/graph/image-catalog';
import {
  isImageCatalogShape,
  parseImageCatalog,
  serializeImageCatalog,
} from '@/graph/image-catalog-file';
import { hostKeyOf } from '@/lib/remote-host';
import { registerListRetry } from '@/store/kit/list-retry';
import { createTargetScoped } from '@/store/kit/target-scoped';
import { WRITE_DELAY_MS } from '@/store/persist/app-db';
import { comfyPort } from '@/store/ports/comfy-port';
import { useSettingsStore } from '@/store/use-settings-store';

interface ImageFilesState {
  readonly catalogs: ReadonlyMap<string, ImageCatalog>;
  readonly load: (baseUrl: string) => Promise<void>;
  readonly noteInputs: (baseUrl: string, options: readonly unknown[]) => void;
  readonly noteRuns: (baseUrl: string, runs: readonly FinishedRun[]) => void;
  readonly noteUpload: (baseUrl: string, value: string, at: number) => void;
  readonly noteModified: (baseUrl: string, key: string, at: number | null) => void;
  readonly noteGone: (
    baseUrl: string,
    file: { readonly type: string; readonly subfolder: string; readonly filename: string },
  ) => void;
  readonly forgetSession: (baseUrl: string, session: string) => void;
}

const loading = new Map<string, Promise<void>>();

const LIST_TYPES = ['temp', 'output', 'input'] as const;

interface PendingWrite {
  readonly baseUrl: string;
  readonly types: Set<string>;
  readonly removed: Set<string>;
}

const pending = new Map<string, PendingWrite>();
const unwritten = new Map<string, PendingWrite>();
let flushTimer: ReturnType<typeof setTimeout> | null = null;

const EMPTY: ImageCatalog = new Map();

export const useImageFilesStore = createTargetScoped(createImageFilesStore);

function createImageFilesStore(): StoreApi<ImageFilesState> {
  return createStore<ImageFilesState>()((set, get) => {
    const apply = (baseUrl: string, change: (catalog: ImageCatalog) => CatalogChange): void => {
      const host = hostKeyOf(baseUrl);
      const result = change(get().catalogs.get(host) ?? EMPTY);
      if (result.changed.length === 0 && result.removed.length === 0) return;
      set((state) => ({ catalogs: new Map(state.catalogs).set(host, result.catalog) }));
      schedule(baseUrl, [...result.changed, ...result.removed], result.removed);
    };

    return {
      catalogs: new Map(),
      load: (baseUrl) => {
        const host = hostKeyOf(baseUrl);
        if (baseUrl.length === 0) return Promise.resolve();
        const started = loading.get(host);
        if (started !== undefined) return started;
        const task = readLists(baseUrl)
          .catch((): ImageCatalog => EMPTY)
          .then((stored) => {
            set((state) => {
              const now = state.catalogs.get(host) ?? EMPTY;
              return {
                catalogs: new Map(state.catalogs).set(host, mergeCatalogs(stored, now, new Set())),
              };
            });
          });
        loading.set(host, task);
        return task;
      },
      noteInputs: (baseUrl, options) => apply(baseUrl, (catalog) => withInputs(catalog, options)),
      noteRuns: (baseUrl, runs) => apply(baseUrl, (catalog) => withRuns(catalog, runs)),
      noteUpload: (baseUrl, value, at) =>
        apply(baseUrl, (catalog) => withUpload(catalog, value, at)),
      noteModified: (baseUrl, key, at) =>
        apply(baseUrl, (catalog) => withModifiedAt(catalog, key, at)),
      noteGone: (baseUrl, file) =>
        apply(baseUrl, (catalog) => withGone(catalog, catalogKeyOf(file))),
      forgetSession: (baseUrl, session) =>
        apply(baseUrl, (catalog) => withoutSession(catalog, session)),
    };
  });
}

export function selectCatalog(state: ImageFilesState, baseUrl: string): ImageCatalog {
  return state.catalogs.get(hostKeyOf(baseUrl)) ?? EMPTY;
}

export function isGoneInList(
  baseUrl: string,
  file: { readonly type: string; readonly subfolder: string; readonly filename: string },
  until: number | undefined,
): boolean {
  const record = selectCatalog(useImageFilesStore.of(baseUrl).getState(), baseUrl).get(
    catalogKeyOf(file),
  );
  if (record?.goneAt === undefined) return false;
  return until === undefined || until <= record.goneAt;
}

export async function flushImageFiles(): Promise<void> {
  if (flushTimer !== null) clearTimeout(flushTimer);
  flushTimer = null;
  const batches = [...pending.values()];
  pending.clear();
  if (!useSettingsStore.getState().recordRunHistory) return;
  for (const batch of batches) {
    const failed = new Set<string>();
    for (const type of batch.types) {
      if (!(await writeList(batch.baseUrl, type, batch.removed))) failed.add(type);
    }
    if (failed.size > 0) addPending(unwritten, { ...batch, types: failed });
  }
}

async function readLists(baseUrl: string): Promise<ImageCatalog> {
  const port = comfyPort().runHistory;
  const lists = await Promise.all(
    LIST_TYPES.map((type) =>
      port.fetchImageFiles(baseUrl, type).then(parseImageCatalog, (): ImageCatalog => EMPTY),
    ),
  );
  return new Map(lists.flatMap((list) => [...list]));
}

async function writeList(
  baseUrl: string,
  type: string,
  removed: ReadonlySet<string>,
): Promise<boolean> {
  const port = comfyPort().runHistory;
  const raw = await port.fetchImageFiles(baseUrl, type).then(
    (body) => ({ body }),
    () => null,
  );
  if (raw === null) return false;
  if (raw.body !== null && !isImageCatalogShape(raw.body)) return true;
  const stored = parseImageCatalog(raw.body);
  const mine = selectCatalog(useImageFilesStore.of(baseUrl).getState(), baseUrl);
  const before = onlyType(stored, type);
  const merged = mergeCatalogs(before, onlyType(mine, type), removed);
  if (isSameCatalog(before, merged)) return true;
  return port.saveImageFiles(baseUrl, type, serializeImageCatalog(merged)).then(
    () => true,
    () => false,
  );
}

function onlyType(catalog: ImageCatalog, type: string): ImageCatalog {
  return new Map([...catalog].filter(([, record]) => record.type === type));
}

export function forgetImageFiles(): void {
  loading.clear();
  pending.clear();
  unwritten.clear();
  for (const [, store] of useImageFilesStore.entries()) store.setState({ catalogs: new Map() });
}

function schedule(baseUrl: string, touched: readonly string[], removed: readonly string[]): void {
  const types = touched
    .map((key) => key.split('|')[0] ?? '')
    .filter((type) => (LIST_TYPES as readonly string[]).includes(type));
  addPending(pending, { baseUrl, types: new Set(types), removed: new Set(removed) });
  if (flushTimer !== null) clearTimeout(flushTimer);
  flushTimer = setTimeout(() => void flushImageFiles(), WRITE_DELAY_MS);
}

function addPending(into: Map<string, PendingWrite>, write: PendingWrite): void {
  const host = hostKeyOf(write.baseUrl);
  const entry = into.get(host) ?? { baseUrl: write.baseUrl, types: new Set(), removed: new Set() };
  for (const type of write.types) entry.types.add(type);
  for (const key of write.removed) entry.removed.add(key);
  into.set(host, entry);
}

registerListRetry('image-files', (baseUrl) => {
  const host = hostKeyOf(baseUrl);
  const entry = unwritten.get(host);
  if (entry === undefined) return;
  unwritten.delete(host);
  addPending(pending, entry);
  void flushImageFiles();
});
