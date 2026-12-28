import type { StateCreator } from 'zustand';

import { inLevel } from '@/graph/level-edit';
import { convertNodeIn } from '@/graph/node-convert/node-convert';
import { levelOfId } from '@/graph/subgraph-level';
import { createGraphKit } from '@/store/slices/graph-kit';
import type { GraphState } from '@/store/use-graph-store';

type GraphConvertActions = Pick<GraphState, 'convertNode'>;

export const createGraphConvertSlice: StateCreator<GraphState, [], [], GraphConvertActions> = (
  rawSet,
  get,
) => {
  const { set, apply } = createGraphKit(rawSet, get);
  return {
    convertNode: (nodeId, definitions) => {
      const workflow = get().workflow;
      if (!workflow) return;

      const next = inLevel(workflow, levelOfId(nodeId), (level) =>
        convertNodeIn(level, nodeId, definitions),
      );
      set(apply(workflow, next));
    },
  };
};
