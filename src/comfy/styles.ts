import { fetchJson, fetchText, postText, type RequestOptions } from '@/comfy/client';
import { userdataItemUrl, userdataWriteUrl } from '@/comfy/endpoints';
import { isMissing, isNotFound } from '@/comfy/request-error';
import { listUserdataPaths } from '@/comfy/userdata';
import { KISARA_STYLES_DIR, styleFilePath } from '@/graph/kisara-files';
import {
  EMPTY_STYLE_TABLE,
  parseStyleFile,
  parseStyleTable,
  savedStyleName,
  serializeStyleFile,
  type SavedStyle,
  type SavedStyleFiles,
  type StyleTable,
} from '@/graph/styles';

const STYLES_FILE = 'styles.csv';

export async function fetchStyleTable(
  baseUrl: string,
  options: RequestOptions = {},
): Promise<StyleTable> {
  try {
    return parseStyleTable(await fetchText(userdataItemUrl(baseUrl, STYLES_FILE), options));
  } catch (error) {
    if (isNotFound(error)) return EMPTY_STYLE_TABLE;
    throw error;
  }
}

async function fetchSavedStyleAt(
  baseUrl: string,
  path: string,
  options: RequestOptions,
): Promise<SavedStyle | 'unreadable' | null> {
  try {
    const url = userdataItemUrl(baseUrl, `${KISARA_STYLES_DIR}/${path}`);
    return parseStyleFile(await fetchJson(url, { cache: 'no-store', ...options })) ?? 'unreadable';
  } catch (error) {
    if (isNotFound(error)) return null;
    if (isMissing(error)) return 'unreadable';
    throw error;
  }
}

export async function fetchSavedStyles(
  baseUrl: string,
  options: RequestOptions = {},
): Promise<SavedStyleFiles> {
  const paths = (await listUserdataPaths(baseUrl, KISARA_STYLES_DIR, options))
    .filter((path) => path.endsWith('.json'))
    .sort();
  const read = await Promise.all(paths.map((path) => fetchSavedStyleAt(baseUrl, path, options)));
  return {
    entries: read.filter((entry) => entry !== null && entry !== 'unreadable'),
    unreadable: paths.filter((_, index) => read[index] === 'unreadable'),
  };
}

export function fetchSavedStyle(
  baseUrl: string,
  name: string,
  options: RequestOptions = {},
): Promise<SavedStyle | 'unreadable' | null> {
  return fetchSavedStyleAt(baseUrl, styleFilePath(name), options);
}

export async function saveStyle(
  baseUrl: string,
  entry: SavedStyle,
  options: RequestOptions = {},
): Promise<void> {
  const path = `${KISARA_STYLES_DIR}/${styleFilePath(savedStyleName(entry))}`;
  await postText(userdataWriteUrl(baseUrl, path, true), serializeStyleFile(entry), options);
}
