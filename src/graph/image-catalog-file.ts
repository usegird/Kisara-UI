import {
  catalogKeyOf,
  type ImageCatalog,
  type ImageFileRecord,
  type ImageFileSource,
} from '@/graph/image-catalog';
import { isRecord, isUnknownArray } from '@/lib/guards';

const IMAGE_FILE_LIST_VERSION = 1;

const SOURCES: readonly unknown[] = ['option', 'run', 'upload'];

function isSource(value: unknown): value is ImageFileSource {
  return SOURCES.includes(value);
}

export function serializeImageCatalog(catalog: ImageCatalog): string {
  return JSON.stringify({ version: IMAGE_FILE_LIST_VERSION, files: [...catalog.values()] });
}

export function isImageCatalogShape(raw: unknown): boolean {
  return isRecord(raw) && typeof raw.version === 'number' && isUnknownArray(raw.files);
}

export function parseImageCatalog(raw: unknown): ImageCatalog {
  const catalog = new Map<string, ImageFileRecord>();
  if (!isRecord(raw) || raw.version !== IMAGE_FILE_LIST_VERSION || !isUnknownArray(raw.files)) {
    return catalog;
  }
  for (const item of raw.files) {
    const record = parseRecord(item);
    if (record !== null) catalog.set(catalogKeyOf(record), record);
  }
  return catalog;
}

function parseRecord(raw: unknown): ImageFileRecord | null {
  if (!isRecord(raw)) return null;
  const { type, subfolder, filename, modifiedAt, source, session, goneAt } = raw;
  if (typeof type !== 'string' || typeof subfolder !== 'string' || typeof filename !== 'string') {
    return null;
  }
  if (!isSource(source)) return null;
  return {
    type,
    subfolder,
    filename,
    modifiedAt: typeof modifiedAt === 'number' ? modifiedAt : null,
    source,
    ...(typeof session === 'string' ? { session } : {}),
    ...(typeof goneAt === 'number' ? { goneAt } : {}),
  };
}
