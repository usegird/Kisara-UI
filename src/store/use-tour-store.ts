import { create } from 'zustand';

import type { MessageKey } from '@/i18n';

export type TourSide = 'top' | 'bottom' | 'left' | 'right';

export type TourAdvanceEvent = 'click' | 'change' | 'input' | 'removed';

export interface TourContext {
  readonly tabOf: (key: string) => string | undefined;
}

export interface TourWatch {
  readonly subscribe: (listener: () => void) => () => void;
}

export interface TourDone {
  readonly start: (context: TourContext) => () => boolean;
  readonly watch?: readonly TourWatch[];
}

export interface TourStep {
  readonly target: string;
  readonly title?: MessageKey;
  readonly body: MessageKey;
  readonly side?: TourSide;
  readonly advanceOn?: TourAdvanceEvent;
  readonly prepare?: () => void;
  readonly action?: (context: TourContext) => void | Promise<void>;
  readonly bind?: string;
  readonly scope?: string;
  readonly advanceOnClickOf?: (context: TourContext) => string | undefined;
  readonly doneWhen?: TourDone;
  readonly waiting?: MessageKey;
}

export interface TourDefinition {
  readonly id: string;
  readonly steps: readonly [TourStep, ...TourStep[]];
}

export type TourEntry = 'button' | 'target';

interface TourState {
  readonly tour: TourDefinition | null;
  readonly index: number;
  readonly entry: TourEntry;
  readonly run: number;
  readonly tabs: Readonly<Record<string, string>>;
  readonly start: (tour: TourDefinition) => void;
  readonly next: (entry: TourEntry) => void;
  readonly back: () => void;
  readonly end: () => void;
  readonly bindTab: (key: string, tabId: string) => void;
}

export const useTourStore = create<TourState>()((set) => ({
  tour: null,
  index: 0,
  entry: 'button',
  run: 0,
  tabs: {},
  start: (tour) =>
    set((state) => ({ tour, index: 0, entry: 'button', run: state.run + 1, tabs: {} })),
  next: (entry) =>
    set((state) => {
      if (state.tour === null) return state;
      if (state.index + 1 >= state.tour.steps.length) return { tour: null, index: 0 };
      return { index: state.index + 1, entry };
    }),
  back: () =>
    set((state) => (state.index === 0 ? state : { index: state.index - 1, entry: 'button' })),
  end: () => set({ tour: null, index: 0, tabs: {} }),
  bindTab: (key, tabId) => set((state) => ({ tabs: { ...state.tabs, [key]: tabId } })),
}));

export function tourContext(): TourContext {
  return {
    tabOf: (key) =>
      Object.hasOwn(useTourStore.getState().tabs, key)
        ? useTourStore.getState().tabs[key]
        : undefined,
  };
}
