import { useState } from 'react';

import {
  keepImageOrder,
  sortImageItems,
  type ImageItem,
  type ImageSortKey,
} from '@/graph/image-options';

interface FrozenOrder {
  readonly sort: string;
  readonly order: readonly string[];
}

interface ImageSort {
  readonly key: ImageSortKey;
  readonly ascending: boolean;
}

export function useFrozenOrder(
  items: readonly ImageItem[],
  sort: ImageSort,
  enabled: boolean,
): { readonly order: readonly string[] | null; readonly reset: () => void } {
  const [frozen, setFrozen] = useState<FrozenOrder | null>(null);
  const reset = (): void => setFrozen(null);
  if (!enabled) return { order: null, reset };
  const sortId = `${sort.key}:${String(sort.ascending)}`;
  if (frozen === null || frozen.sort !== sortId) {
    const order = sortImageItems(items, sort.ascending, sort.key).map((item) => item.value);
    setFrozen({ sort: sortId, order });
    return { order, reset };
  }
  return { order: frozen.order, reset };
}

export function orderedImageItems(
  items: readonly ImageItem[],
  sort: ImageSort,
  order: readonly string[] | null,
): ImageItem[] {
  if (order === null) return sortImageItems(items, sort.ascending, sort.key);
  const remote = items.filter((item) => item.remote === true);
  return [
    ...keepImageOrder(
      items.filter((item) => item.remote !== true),
      order,
    ),
    ...sortImageItems(remote, sort.ascending, sort.key),
  ];
}
