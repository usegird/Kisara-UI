import type { Chat, ChatMeta } from '@/chat/types';

export type ForkMeta = Pick<ChatMeta, 'id' | 'updatedAt' | 'forkedFrom'>;

export type ForkDepth = 0 | 1 | 2;

export interface ForkRow<T> {
  readonly item: T;
  readonly depth: ForkDepth;
  readonly latest: number;
}

export interface ForkChange {
  readonly id: string;
  readonly forkedFrom: string | undefined;
  readonly updatedAt: number;
}

interface ForkNode<T> {
  readonly item: T;
  readonly children: readonly ForkNode<T>[];
  readonly latest: number;
}

export function forkRows<T extends ForkMeta>(items: readonly T[]): ForkRow<T>[] {
  const rows: ForkRow<T>[] = [];
  const append = (node: ForkNode<T>, depth: ForkDepth, latest: number): void => {
    rows.push({ item: node.item, depth, latest });
    for (const child of node.children) append(child, depth === 0 ? 1 : 2, latest);
  };
  for (const root of forkForest(items)) append(root, 0, root.latest);
  return rows;
}

export function changesOnRemove(items: readonly ForkMeta[], id: string): ForkChange[] {
  const found = findInForest(forkForest(items), id);
  if (found === null) return [];
  const { node, parent, root } = found;
  return node.children.map(({ item }, index) => ({
    id: item.id,
    forkedFrom: parent?.item.id,
    updatedAt: parent === null ? Math.max(item.updatedAt, root.latest - index) : item.updatedAt,
  }));
}

export function changeOnDetach(items: readonly ForkMeta[], id: string): ForkChange | null {
  const found = findInForest(forkForest(items), id);
  if (found === null || found.parent === null) return null;
  const { node, root } = found;
  return { id, forkedFrom: undefined, updatedAt: Math.max(node.item.updatedAt, root.latest - 1) };
}

export function withoutFork(chat: Chat): Chat {
  return { ...chat, forkedFrom: undefined };
}

export function parseForkedFrom(raw: unknown): Pick<Chat, 'forkedFrom'> {
  return typeof raw === 'string' && raw.length > 0 ? { forkedFrom: raw } : {};
}

function forkForest<T extends ForkMeta>(items: readonly T[]): ForkNode<T>[] {
  const ids = new Set(items.map((item) => item.id));
  const childrenOf = new Map<string, T[]>();
  const roots: T[] = [];
  for (const item of items) {
    if (item.forkedFrom === undefined || !ids.has(item.forkedFrom)) {
      roots.push(item);
      continue;
    }
    const siblings = childrenOf.get(item.forkedFrom);
    if (siblings === undefined) childrenOf.set(item.forkedFrom, [item]);
    else siblings.push(item);
  }

  const placed = new Set<string>();
  const nodeOf = (item: T): ForkNode<T> => {
    placed.add(item.id);
    const children = (childrenOf.get(item.id) ?? [])
      .filter((child) => !placed.has(child.id))
      .map(nodeOf)
      .sort(byLatest);
    return { item, children, latest: Math.max(item.updatedAt, children[0]?.latest ?? -Infinity) };
  };
  const forest = roots.map(nodeOf);
  for (const item of items) if (!placed.has(item.id)) forest.push(nodeOf(item));
  return forest.sort(byLatest);
}

function byLatest<T>(a: ForkNode<T>, b: ForkNode<T>): number {
  return b.latest - a.latest;
}

interface FoundNode<T> {
  readonly node: ForkNode<T>;
  readonly parent: ForkNode<T> | null;
  readonly root: ForkNode<T>;
}

function findInForest<T extends ForkMeta>(
  forest: readonly ForkNode<T>[],
  id: string,
): FoundNode<T> | null {
  const search = (
    node: ForkNode<T>,
    parent: ForkNode<T> | null,
    root: ForkNode<T>,
  ): FoundNode<T> | null => {
    if (node.item.id === id) return { node, parent, root };
    for (const child of node.children) {
      const found = search(child, node, root);
      if (found !== null) return found;
    }
    return null;
  };
  for (const root of forest) {
    const found = search(root, null, root);
    if (found !== null) return found;
  }
  return null;
}
