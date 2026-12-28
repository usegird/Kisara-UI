import type { InputDefinition, NodeDefinition, NodeDefinitionMap } from '@/graph/types';
import { toSlashPath } from '@/lib/file-name';
import { matchesAnyTerm, rankBySearch, searchTerms } from '@/lib/search-terms';

const ANNOTATED_VALUE = /^(.*) \[(input|output|temp)\]$/u;

export function isImageUpload(config: Readonly<Record<string, unknown>>): boolean {
  const value = config.image_upload;
  return value !== undefined && value !== null && value !== false;
}

export interface ImageItem {
  readonly value: string;
  readonly path: string;
  readonly label: string;
  readonly directory?: string | undefined;
  readonly modifiedAt?: number | null | undefined;
  readonly remote?: boolean | undefined;
}

export function buildImageItems(options: readonly unknown[]): ImageItem[] {
  const items: ImageItem[] = [];

  for (const option of options) {
    if (typeof option !== 'string' || option.length === 0) continue;

    const path = toSlashPath(option);
    items.push({ value: option, path, label: path.split('/').pop() ?? path });
  }
  return items;
}

export function inputImageDefinition(definitions: NodeDefinitionMap): NodeDefinition | null {
  for (const definition of definitions.values()) {
    if (definition.inputs.some(isInputImage)) return definition;
  }
  return null;
}

export function inputImageOptions(definition: NodeDefinition): readonly unknown[] | null {
  return definition.inputs.find(isInputImage)?.options ?? null;
}

function isInputImage({ config }: InputDefinition): boolean {
  return isImageUpload(config) && (config.image_folder ?? 'input') === 'input';
}

export type ImageSortKey = 'name' | 'modified';

export function sortImageItems(
  items: readonly ImageItem[],
  ascending: boolean,
  key: ImageSortKey = 'name',
): ImageItem[] {
  const direction = ascending ? 1 : -1;
  const byName = (left: ImageItem, right: ImageItem): number =>
    left.path.localeCompare(right.path) * direction;
  if (key === 'name') return [...items].sort(byName);
  const dated = items.filter((item) => typeof item.modifiedAt === 'number');
  const undated = items.filter((item) => typeof item.modifiedAt !== 'number');
  dated.sort(
    (left, right) =>
      ((left.modifiedAt ?? 0) - (right.modifiedAt ?? 0)) * direction || byName(left, right),
  );
  return [...dated, ...undated.sort((left, right) => left.path.localeCompare(right.path))];
}

export function localImagesFirst(items: readonly ImageItem[]): ImageItem[] {
  return [
    ...items.filter((item) => item.remote !== true),
    ...items.filter((item) => item.remote === true),
  ];
}

export function inImageDirectory(items: readonly ImageItem[], directory: string): ImageItem[] {
  if (directory.length === 0) return [...items];
  return items.filter(
    (item) =>
      item.directory !== undefined &&
      (item.directory === directory || item.directory.startsWith(`${directory}/`)),
  );
}

export function keepImageOrder(items: readonly ImageItem[], order: readonly string[]): ImageItem[] {
  const at = new Map(order.map((value, index) => [value, index]));
  const known = items.filter((item) => at.has(item.value));
  known.sort((left, right) => (at.get(left.value) ?? 0) - (at.get(right.value) ?? 0));
  return [...known, ...items.filter((item) => !at.has(item.value))];
}

export function filterImageItems(items: readonly ImageItem[], query: string): ImageItem[] {
  const terms = searchTerms(query);
  const matched = items.filter((item) => matchesAnyTerm(item.path, terms));
  return rankBySearch(matched, query, (item) => ({
    names: [item.label, item.path],
    texts: [item.path],
  }));
}

interface ImageFile {
  readonly filename: string;
  readonly subfolder: string;
  readonly type: string;
}

export function imageFileOfValue(value: string): ImageFile | null {
  const annotated = ANNOTATED_VALUE.exec(value);
  const name = toSlashPath(annotated?.[1] ?? value);
  const type = annotated?.[2] ?? 'input';

  const cut = name.lastIndexOf('/');
  const filename = cut < 0 ? name : name.slice(cut + 1);
  if (filename.length === 0) return null;
  return { filename, subfolder: cut < 0 ? '' : name.slice(0, cut), type };
}

export function imageFileValue(file: ImageFile): string {
  const name = file.subfolder.length === 0 ? file.filename : `${file.subfolder}/${file.filename}`;
  return file.type === 'input' ? name : `${name} [${file.type}]`;
}
