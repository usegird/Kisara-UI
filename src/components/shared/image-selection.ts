import type { ImageItem } from '@/graph/image-options';

export const NONE_IMAGE = '\u0000none';

export function initialSelectionOf(value: string, noneLabel: string | undefined): string | null {
  if (value !== '') return value;
  return noneLabel === undefined ? null : NONE_IMAGE;
}

export function selectedItemOf(
  selected: string | null,
  none: ImageItem | null,
  items: readonly ImageItem[],
): ImageItem | null {
  if (selected === null) return null;
  if (selected === NONE_IMAGE) return none;
  return items.find((item) => item.value === selected) ?? null;
}
