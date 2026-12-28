import { imageFileOfValue, imageFileValue, type ImageItem } from '@/graph/image-options';
import { isVideoFile } from '@/lib/media-file';

interface ImageFileRef {
  readonly type: string;
  readonly subfolder: string;
  readonly filename: string;
}

export type ImageFileSource = 'option' | 'run' | 'upload';

export interface ImageFileRecord {
  readonly type: string;
  readonly subfolder: string;
  readonly filename: string;
  readonly modifiedAt: number | null;
  readonly source: ImageFileSource;
  readonly session?: string | undefined;
  readonly goneAt?: number | undefined;
}

export type ImageCatalog = ReadonlyMap<string, ImageFileRecord>;

export interface CatalogChange {
  readonly catalog: ImageCatalog;
  readonly changed: readonly string[];
  readonly removed: readonly string[];
}

export interface FinishedRun {
  readonly outputs: readonly ImageFileRef[];
  readonly finishedAt: number | null;
  readonly session?: string | null | undefined;
}

export function catalogKeyOf(file: ImageFileRef): string {
  return `${file.type}|${file.subfolder}|${file.filename}`;
}

export function withInputs(catalog: ImageCatalog, options: readonly unknown[]): CatalogChange {
  const next = new Map(catalog);
  const keep = new Set<string>();
  const changed: string[] = [];
  for (const option of options) {
    const file = typeof option === 'string' ? imageFileOfValue(option) : null;
    if (file?.type !== 'input') continue;
    const key = catalogKeyOf(file);
    keep.add(key);
    if (next.has(key)) continue;
    next.set(key, { ...file, modifiedAt: null, source: 'option' });
    changed.push(key);
  }
  const removed = [...next]
    .filter(
      ([key, record]) => record.type === 'input' && record.source === 'option' && !keep.has(key),
    )
    .map(([key]) => key);
  for (const key of removed) next.delete(key);
  return { catalog: next, changed, removed };
}

export function withRuns(catalog: ImageCatalog, runs: readonly FinishedRun[]): CatalogChange {
  const next = new Map(catalog);
  const changed: string[] = [];
  for (const run of runs) {
    for (const file of run.outputs) {
      if ((file.type !== 'output' && file.type !== 'temp') || isVideoFile(file.filename)) continue;
      const key = catalogKeyOf(file);
      const known = next.get(key);
      const record = runRecordOf(known, file, run);
      if (record === known) continue;
      next.set(key, record);
      changed.push(key);
    }
  }
  return { catalog: next, changed, removed: [] };
}

export function withUpload(catalog: ImageCatalog, value: string, at: number): CatalogChange {
  const file = imageFileOfValue(value);
  if (file === null) return { catalog, changed: [], removed: [] };
  const key = catalogKeyOf(file);
  return {
    catalog: new Map(catalog).set(key, { ...file, modifiedAt: at, source: 'upload' }),
    changed: [key],
    removed: [],
  };
}

export function withModifiedAt(
  catalog: ImageCatalog,
  key: string,
  at: number | null,
): CatalogChange {
  const record = catalog.get(key);
  if (record === undefined || record.goneAt !== undefined || record.modifiedAt === at) {
    return { catalog, changed: [], removed: [] };
  }
  return {
    catalog: new Map(catalog).set(key, { ...record, modifiedAt: at }),
    changed: [key],
    removed: [],
  };
}

export function withGone(catalog: ImageCatalog, key: string): CatalogChange {
  const record = catalog.get(key);
  if (record === undefined || record.goneAt !== undefined) {
    return { catalog, changed: [], removed: [] };
  }
  return {
    catalog: new Map(catalog).set(key, { ...record, goneAt: record.modifiedAt ?? 0 }),
    changed: [key],
    removed: [],
  };
}

export function withoutSession(catalog: ImageCatalog, session: string): CatalogChange {
  const removed = [...catalog]
    .filter(([, record]) => record.source === 'run' && record.session === session)
    .map(([key]) => key);
  if (removed.length === 0) return { catalog, changed: [], removed: [] };
  const next = new Map(catalog);
  for (const key of removed) next.delete(key);
  return { catalog: next, changed: [], removed };
}

export function mergeCatalogs(
  stored: ImageCatalog,
  mine: ImageCatalog,
  removed: ReadonlySet<string>,
): ImageCatalog {
  const next = new Map(stored);
  for (const [key, record] of mine) {
    const other = next.get(key);
    next.set(key, other === undefined ? record : newerOf(other, record));
  }
  for (const key of removed) next.delete(key);
  return next;
}

export function isSameCatalog(left: ImageCatalog, right: ImageCatalog): boolean {
  if (left.size !== right.size) return false;
  for (const [key, record] of left) {
    const other = right.get(key);
    if (other === undefined || !isSameRecord(record, other)) return false;
  }
  return true;
}

function isSameRecord(left: ImageFileRecord, right: ImageFileRecord): boolean {
  return (
    left.type === right.type &&
    left.subfolder === right.subfolder &&
    left.filename === right.filename &&
    left.modifiedAt === right.modifiedAt &&
    left.source === right.source &&
    left.session === right.session &&
    left.goneAt === right.goneAt
  );
}

export function catalogItems(catalog: ImageCatalog): ImageItem[] {
  return [...catalog.values()].flatMap((record) => {
    if (record.goneAt !== undefined) return [];
    const directory =
      record.subfolder.length === 0 ? record.type : `${record.type}/${record.subfolder}`;
    return [
      {
        value: imageFileValue(record),
        path: `${directory}/${record.filename}`,
        label: record.filename,
        directory,
        modifiedAt: record.modifiedAt,
      },
    ];
  });
}

function runRecordOf(
  known: ImageFileRecord | undefined,
  file: ImageFileRef,
  run: FinishedRun,
): ImageFileRecord {
  const { finishedAt } = run;
  const session = run.session ?? undefined;
  if (known === undefined) {
    return {
      type: file.type,
      subfolder: file.subfolder,
      filename: file.filename,
      modifiedAt: finishedAt,
      source: 'run',
      ...(session === undefined ? {} : { session }),
    };
  }
  if (known.goneAt !== undefined) {
    if (finishedAt === null || finishedAt <= known.goneAt) return known;
    return { ...known, modifiedAt: finishedAt, source: 'run', session, goneAt: undefined };
  }
  if (finishedAt === null || (known.modifiedAt !== null && known.modifiedAt >= finishedAt)) {
    return known;
  }
  return { ...known, modifiedAt: finishedAt, session: session ?? known.session };
}

function newerOf(left: ImageFileRecord, right: ImageFileRecord): ImageFileRecord {
  const newer = (right.modifiedAt ?? 0) >= (left.modifiedAt ?? 0) ? right : left;
  const goneAt = maxDefined(left.goneAt, right.goneAt);
  const modifiedAt = newer.modifiedAt;
  const alive = goneAt === undefined || (modifiedAt !== null && modifiedAt > goneAt);
  return { ...newer, goneAt: alive ? undefined : goneAt };
}

function maxDefined(left: number | undefined, right: number | undefined): number | undefined {
  if (left === undefined) return right;
  if (right === undefined) return left;
  return Math.max(left, right);
}
