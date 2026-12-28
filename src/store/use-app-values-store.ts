import { create } from 'zustand';

import { withAppValue } from '@/graph/app-input-values';
import { sameEntries } from '@/lib/reuse-equal';
import { useGraphStore } from '@/store/use-graph-store';
import { isLoadedTabLocked } from '@/store/use-workflow-proposal-store';

export type AppValues = ReadonlyMap<string, Readonly<Record<string, unknown>>>;

interface AppValuesState {
  readonly values: AppValues;
  readonly setValue: (promptNodeId: string, widgetName: string, value: unknown) => void;
  readonly clear: () => void;
  readonly restore: (values: AppValues) => void;
}

export const useAppValuesStore = create<AppValuesState>()((set, get) => ({
  values: new Map<string, Record<string, unknown>>(),

  setValue: (promptNodeId, widgetName, value) => {
    if (isLoadedTabLocked()) return;
    const { values } = get();
    const next = withAppValue(values, promptNodeId, widgetName, value);
    if (sameEntries(values, next)) return;
    useGraphStore.getState().recordAppValues(values);
    set({ values: next });
  },

  clear: () => set({ values: new Map<string, Record<string, unknown>>() }),

  restore: (values) => set({ values }),
}));
