import type { StoreApi } from 'zustand';

import { alignSlots } from '@/graph/align-slots';
import { dropLinkedAppInputs } from '@/graph/app-inputs';
import { settleLayout } from '@/graph/order';
import { unlinkedDisplayIds } from '@/graph/subgraph-display';
import type { NodeId, Workflow } from '@/graph/types';
import { sameContent } from '@/lib/reuse-equal';
import { loadedTabComfyUrl } from '@/store/kit/page-sessions';
import type { AppValues } from '@/store/use-app-values-store';
import { useDefinitionsStore } from '@/store/use-definitions-store';
import type { GraphHistory, GraphState } from '@/store/use-graph-store';
import { isLoadedTabLocked } from '@/store/use-workflow-proposal-store';

const HISTORY_LIMIT = 100;

const MERGE_WITHIN_MS = 1000;

export const EMPTY_HISTORY: GraphHistory = { past: [], future: [] };

export const NO_SELECTION: readonly NodeId[] = [];

export function emptyGraphContent(): Pick<
  GraphState,
  | 'workflow'
  | 'name'
  | 'savedPath'
  | 'savedOn'
  | 'savedOwn'
  | 'selectedNodeIds'
  | 'selectedLinkId'
  | 'dirty'
  | 'hiddenCandidates'
  | 'history'
> {
  return {
    workflow: null,
    name: '',
    savedPath: null,
    savedOn: null,
    savedOwn: false,
    selectedNodeIds: NO_SELECTION,
    selectedLinkId: null,
    dirty: false,
    hiddenCandidates: new Set(),
    history: EMPTY_HISTORY,
  };
}

export const BLANK_NONE: ReadonlySet<string> = new Set();

export interface GraphMoment {
  readonly workflow: Workflow;
  readonly selectedNodeIds: readonly NodeId[];
  readonly hiddenCandidates: ReadonlySet<NodeId>;
  readonly appValues?: AppValues | undefined;
}

type UpdatePatch = Pick<GraphState, 'workflow' | 'dirty' | 'hiddenCandidates'>;

interface EditOptions {
  readonly merge?: string | undefined;
  readonly appValues?: AppValues | undefined;
  readonly unrecorded?: boolean | undefined;
}

interface GraphKit {
  readonly set: (patch: Partial<GraphState>, options?: EditOptions) => void;
  readonly apply: (workflow: Workflow, next: Workflow) => UpdatePatch;
}

let unrecordedRun = false;

export function runUnrecorded(run: () => void): void {
  unrecordedRun = true;
  try {
    run();
  } finally {
    unrecordedRun = false;
  }
}

export function createGraphKit(
  rawSet: StoreApi<GraphState>['setState'],
  get: () => GraphState,
): GraphKit {
  const set: GraphKit['set'] = (patch, options = {}) => {
    const state = get();
    const before = state.workflow;
    const after = patch.workflow;
    if (before && after === before) {
      rawSet({ ...patch, dirty: state.dirty });
      return;
    }
    if (before && after) {
      if (isLoadedTabLocked()) return;
      const definitions = useDefinitionsStore.of(loadedTabComfyUrl()).getState().definitions;
      const workflow = alignSlots(before, after, definitions);
      const history =
        unrecordedRun || options.unrecorded === true
          ? state.history
          : recorded(state, before, workflow, options);
      rawSet({ ...patch, workflow, history });
      return;
    }
    rawSet(patch);
  };
  const apply = (workflow: Workflow, next: Workflow): UpdatePatch =>
    update(get().hiddenCandidates, workflow, next);
  return { set, apply };
}

export function withMoment(history: GraphHistory, moment: GraphMoment): GraphHistory {
  return { past: [...history.past, moment].slice(-HISTORY_LIMIT), future: [] };
}

function recorded(
  state: GraphState,
  before: Workflow,
  after: Workflow,
  { merge, appValues }: EditOptions,
): GraphHistory {
  const { history } = state;
  if (appValues === undefined && sameContent(before, after)) return history;
  if (merge === undefined) return withMoment(history, momentOf(state, before, appValues));

  const open = { key: merge, at: Date.now() };
  const last = history.past.at(-1);
  const continued =
    last !== undefined &&
    history.open?.key === merge &&
    open.at - history.open.at < MERGE_WITHIN_MS;
  if (!continued) return { ...withMoment(history, momentOf(state, before)), open };
  if (sameContent(last.workflow, after)) return { past: history.past.slice(0, -1), future: [] };
  return { ...history, open };
}

export function momentOf(
  state: GraphState,
  workflow: Workflow,
  appValues?: AppValues,
): GraphMoment {
  return {
    workflow,
    selectedNodeIds: state.selectedNodeIds,
    hiddenCandidates: state.hiddenCandidates,
    ...(appValues === undefined ? {} : { appValues }),
  };
}

export function keptSelection(
  selected: readonly NodeId[],
  kept: readonly NodeId[],
): readonly NodeId[] {
  if (kept.length === selected.length) return selected;
  return kept.length > 0 ? kept : NO_SELECTION;
}

function update(candidates: ReadonlySet<NodeId>, workflow: Workflow, next: Workflow): UpdatePatch {
  if (next === workflow) return { workflow, dirty: false, hiddenCandidates: candidates };

  const settled = dropLinkedAppInputs(settleLayout(workflow, next));
  const unlinked = unlinkedDisplayIds(settled);
  const kept = [...candidates].filter((id) => unlinked.has(id));
  return {
    workflow: settled,
    dirty: true,
    hiddenCandidates: kept.length === candidates.size ? candidates : new Set(kept),
  };
}
