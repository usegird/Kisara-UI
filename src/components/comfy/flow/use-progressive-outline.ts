import type { DragStartEvent } from '@dnd-kit/core';
import { createContext, useContext, useEffect, useState } from 'react';
import { createStore, useStore, type StoreApi } from 'zustand';

import type { OutlineEntry } from '@/components/comfy/flow/card-outline';
import type { NodeView } from '@/graph/rows';
import { levelOfId } from '@/graph/subgraph-level';
import type { NodeId } from '@/graph/types';
import { cancelAfterPaint, scheduleAfterPaint } from '@/lib/after-paint';
import { useTabsStore } from '@/store/use-tabs-store';

const FIRST_CARDS = 6;
const ALL_AT_ONCE_CARDS = 24;
const GROWTH = 0.5;
const MIN_STEP = 4;

export interface DrawProgress {
  readonly key: string;
  readonly cards: number;
}

export interface DrawSource {
  readonly store: StoreApi<DrawProgress>;
  readonly visit: string;
}

export const DrawContext = createContext<DrawSource | null>(null);

export interface ProgressiveDraw {
  readonly source: DrawSource;
  readonly partial: boolean;
  readonly revealCard: (id: NodeId) => void;
  readonly onDragStart: (event: DragStartEvent) => void;
}

const ALL_DRAWN: DrawSource = {
  store: createStore<DrawProgress>(() => ({ key: '', cards: Number.POSITIVE_INFINITY })),
  visit: '',
};

export function useProgressiveDraw(
  views: readonly NodeView[],
  reveal: (id: NodeId) => void,
  dragStart: (event: DragStartEvent) => void,
): ProgressiveDraw {
  const tabId = useTabsStore((state) => state.activeId);
  const total = views.filter((view) => levelOfId(view.id) === null).length;
  const [store] = useState(() => createStore<DrawProgress>(() => ({ key: '', cards: 0 })));
  const [opened, setOpened] = useState({ tab: tabId, count: 0 });
  if (opened.tab !== tabId) setOpened({ tab: tabId, count: opened.count + 1 });
  const visit = String(opened.count);
  const partial = useStore(store, (state) => cardsFor(state, visit, total) < total);
  const drawAll = (): void => {
    if (cardsFor(store.getState(), visit, total) < total) {
      store.setState({ key: visit, cards: Number.POSITIVE_INFINITY });
    }
  };
  const revealCard = (id: NodeId): void => {
    if (!partial) {
      reveal(id);
      return;
    }
    scheduleAfterPaint(() => reveal(id));
    drawAll();
  };
  const onDragStart = (event: DragStartEvent): void => {
    drawAll();
    dragStart(event);
  };
  return { source: { store, visit }, partial, revealCard, onDragStart };
}

export function useProgressiveOutline(
  outline: readonly OutlineEntry[],
  enabled: boolean,
): readonly OutlineEntry[] {
  const { store, visit } = useContext(DrawContext) ?? ALL_DRAWN;
  const total = enabled ? countCards(outline) : 0;
  const cards = useStore(store, (state) => cardsFor(state, visit, total));
  const cut = enabled ? cutOutline(outline, cards) : null;
  const done = cut === null;

  useEffect(() => {
    if (done) {
      if (total > 0 && store.getState().key !== visit) {
        store.setState({ key: visit, cards: Number.POSITIVE_INFINITY });
      }
      return;
    }
    const handle = scheduleAfterPaint(() => {
      store.setState((now) => {
        const current = cardsFor(now, visit, total);
        const next = current + Math.max(MIN_STEP, Math.ceil(current * GROWTH));
        return { key: visit, cards: next >= total ? Number.POSITIVE_INFINITY : next };
      });
    });
    return () => cancelAfterPaint(handle);
  }, [store, done, cards, visit, total]);

  return cut ?? outline;
}

function cardsFor(state: DrawProgress, visit: string, total: number): number {
  if (state.key === visit) return state.cards;
  return total <= ALL_AT_ONCE_CARDS ? Number.POSITIVE_INFINITY : FIRST_CARDS;
}

function countCards(entries: readonly OutlineEntry[]): number {
  let count = 0;
  for (const entry of entries) count += entry.kind === 'card' ? 1 : countCards(entry.entries);
  return count;
}

function cutOutline(
  outline: readonly OutlineEntry[],
  budget: number,
): readonly OutlineEntry[] | null {
  if (!Number.isFinite(budget)) return null;
  const left = { cards: budget };
  const cut = cutEntries(outline, left);
  return cut === outline ? null : cut;
}

function cutEntries(
  entries: readonly OutlineEntry[],
  left: { cards: number },
): readonly OutlineEntry[] {
  for (let index = 0; index < entries.length; index++) {
    const entry = entries[index];
    if (entry === undefined) break;
    if (left.cards <= 0) return entries.slice(0, index);
    if (entry.kind === 'card') {
      left.cards -= 1;
      continue;
    }
    const inner = cutEntries(entry.entries, left);
    if (inner !== entry.entries) {
      return [...entries.slice(0, index), { ...entry, entries: inner }];
    }
  }
  return entries;
}
