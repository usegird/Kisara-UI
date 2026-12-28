import type { StateCreator } from 'zustand';

import { syncChoiceInputs } from '@/graph/choice-inputs';
import { inLevel } from '@/graph/level-edit';
import { writeNodeSettings } from '@/graph/node-settings';
import { advanceSeeds } from '@/graph/seed-control';
import { writeSubgraphWidget } from '@/graph/subgraph';
import { levelOfId } from '@/graph/subgraph-level';
import { writeOuterValue } from '@/graph/subgraph-values';
import {
  subgraphDefinitions,
  type NodeDefinition,
  type NodeId,
  type Workflow,
} from '@/graph/types';
import { writeWidgetValue } from '@/graph/widgets';
import { createGraphKit } from '@/store/slices/graph-kit';
import type { GraphState } from '@/store/use-graph-store';

type GraphNodeValueActions = Pick<
  GraphState,
  | 'setWidgetValue'
  | 'setProxyWidgetValue'
  | 'setOuterWidgetValue'
  | 'updateNodeSettings'
  | 'advanceSeeds'
>;

interface WrittenLevel {
  readonly level: Workflow;
}

export const createGraphNodeValueSlice: StateCreator<GraphState, [], [], GraphNodeValueActions> = (
  rawSet,
  get,
) => {
  const { set, apply } = createGraphKit(rawSet, get);
  return {
    setWidgetValue: (nodeId, definition, inputName, value) => {
      const workflow = get().workflow;
      if (!workflow) return false;

      let written = false;
      const next = inLevel(workflow, levelOfId(nodeId), (level) => {
        const result = writeWidgetIn(level, nodeId, definition, { inputName, value });
        if (result === null) return level;
        written = true;
        return result.level;
      });
      if (!written) return false;

      set({ workflow: next, dirty: true });
      return true;
    },

    setProxyWidgetValue: (target, value) => {
      const workflow = get().workflow;
      if (!workflow) return false;

      const next = writeSubgraphWidget(workflow, target, value);
      if (!next) return false;

      set({ workflow: next, dirty: true });
      return true;
    },

    setOuterWidgetValue: (nodeId, slot, value) => {
      const workflow = get().workflow;
      if (!workflow) return false;

      const definitions = subgraphDefinitions(workflow);
      let written = false;
      const next = inLevel(workflow, levelOfId(nodeId), (level) => {
        const node = level.nodes.find((candidate) => candidate.id === nodeId);
        const definition = definitions.find((sub) => sub.id === node?.type);
        const updated = node && definition ? writeOuterValue(node, definition, slot, value) : null;
        if (updated === null) return level;
        written = true;
        return {
          ...level,
          nodes: level.nodes.map((candidate) => (candidate.id === nodeId ? updated : candidate)),
        };
      });
      if (!written) return false;

      set({ workflow: next, dirty: true });
      return true;
    },

    updateNodeSettings: (nodeId, patch) => {
      const workflow = get().workflow;
      if (!workflow) return;

      const next = inLevel(workflow, levelOfId(nodeId), (level) => ({
        ...level,
        nodes: level.nodes.map((node) =>
          node.id === nodeId ? writeNodeSettings(node, patch) : node,
        ),
      }));
      const merge = patch.bgcolor === undefined ? undefined : `color:${String(nodeId)}`;
      set(apply(workflow, next), { merge });
    },

    advanceSeeds: (definitions) => {
      const workflow = get().workflow;
      if (!workflow) return;

      rawSet(apply(workflow, advanceSeeds(workflow, definitions)));
    },
  };
};

function writeWidgetIn(
  level: Workflow,
  nodeId: NodeId,
  definition: NodeDefinition,
  input: { readonly inputName: string; readonly value: unknown },
): WrittenLevel | null {
  const target = level.nodes.find((node) => node.id === nodeId);
  const updated = target
    ? writeWidgetValue(target, definition, input.inputName, input.value)
    : null;
  if (!updated) return null;
  const written = {
    ...level,
    nodes: level.nodes.map((node) => (node.id === nodeId ? updated : node)),
  };
  return { level: syncChoiceInputs(written, nodeId, definition) };
}
