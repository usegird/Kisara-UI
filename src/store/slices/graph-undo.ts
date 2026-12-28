import type { StateCreator } from 'zustand';

import { openSubgraphIds, withOpenSubgraphs } from '@/graph/subgraph-level';
import { createGraphKit, momentOf, NO_SELECTION, withMoment } from '@/store/slices/graph-kit';
import { useAppValuesStore, type AppValues } from '@/store/use-app-values-store';
import type { GraphState } from '@/store/use-graph-store';
import { isLoadedTabLocked } from '@/store/use-workflow-proposal-store';

type GraphUndoActions = Pick<GraphState, 'undo' | 'redo' | 'replaceWorkflow' | 'recordAppValues'>;

export const createGraphUndoSlice: StateCreator<GraphState, [], [], GraphUndoActions> = (
  rawSet,
  get,
) => ({
  replaceWorkflow: (next, appValues) => {
    const { workflow } = get();
    if (workflow === null) return;
    if (next === workflow) {
      get().recordAppValues(appValues);
      return;
    }
    const { set, apply } = createGraphKit(rawSet, get);
    const selection = { selectedNodeIds: NO_SELECTION, selectedLinkId: null };
    set({ ...apply(workflow, next), ...selection }, { appValues });
  },

  recordAppValues: (before) => {
    const state = get();
    if (state.workflow === null) return;
    const moment = momentOf(state, state.workflow, before);
    rawSet({ dirty: true, history: withMoment(state.history, moment) });
  },

  undo: () => {
    const state = get();
    const { past, future } = state.history;
    const previous = past.at(-1);
    if (previous === undefined || state.workflow === null || isLoadedTabLocked()) return false;
    const { appValues, ...moment } = previous;
    const current = momentOf(state, state.workflow, swapAppValues(appValues));
    rawSet({
      ...moment,
      selectedLinkId: null,
      workflow: withOpenSubgraphs(previous.workflow, openSubgraphIds(state.workflow)),
      dirty: true,
      history: { past: past.slice(0, -1), future: [...future, current] },
    });
    return true;
  },

  redo: () => {
    const state = get();
    const { past, future } = state.history;
    const next = future.at(-1);
    if (next === undefined || state.workflow === null || isLoadedTabLocked()) return false;
    const { appValues, ...moment } = next;
    const current = momentOf(state, state.workflow, swapAppValues(appValues));
    rawSet({
      ...moment,
      selectedLinkId: null,
      workflow: withOpenSubgraphs(next.workflow, openSubgraphIds(state.workflow)),
      dirty: true,
      history: { past: [...past, current], future: future.slice(0, -1) },
    });
    return true;
  },
});

function swapAppValues(values: AppValues | undefined): AppValues | undefined {
  if (values === undefined) return undefined;
  const { values: before, restore } = useAppValuesStore.getState();
  restore(values);
  return before;
}
