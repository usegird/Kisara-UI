import type { StateCreator } from 'zustand';

import { inLevel } from '@/graph/level-edit';
import { canConnect } from '@/graph/link-types';
import { addLink, removeLink, withWidgetInput } from '@/graph/links';
import { removeNodesFromLevel } from '@/graph/remove-nodes';
import { addEntrance, emptiedEntrances, removeEntrances } from '@/graph/subgraph-entrance';
import { instanceDefinition, levelOfId, sharedLevel, unscopedId } from '@/graph/subgraph-level';
import type { NodeId, Workflow } from '@/graph/types';
import { createGraphKit, keptSelection } from '@/store/slices/graph-kit';
import type { GraphState } from '@/store/use-graph-store';

type GraphLinkActions = Pick<
  GraphState,
  | 'connect'
  | 'connectToWidget'
  | 'disconnect'
  | 'disconnectLinks'
  | 'addSubgraphEntrance'
  | 'removeNode'
  | 'removeNodes'
>;

export const createGraphLinkSlice: StateCreator<GraphState, [], [], GraphLinkActions> = (
  rawSet,
  get,
) => {
  const { set, apply } = createGraphKit(rawSet, get);
  return {
    connect: (originId, originSlot, targetId, targetSlot) => {
      const workflow = get().workflow;
      const origin = { nodeId: originId, slot: originSlot };
      if (!workflow) return;
      if (!canConnect(workflow, origin, { nodeId: targetId, slot: targetSlot })) return;
      const next = inLevel(workflow, sharedLevel([originId, targetId]), (level) =>
        addLink(level, { originId, originSlot, targetId, targetSlot }),
      );
      set(apply(workflow, next));
    },

    connectToWidget: (originId, originSlot, targetId, widget) => {
      const workflow = get().workflow;
      if (!workflow || originId === targetId) return;
      const origin = { nodeId: originId, slot: originSlot };
      const field = { nodeId: targetId, slot: -1, widgetType: widget.type };
      if (!canConnect(workflow, origin, field)) return;

      const next = inLevel(workflow, sharedLevel([originId, targetId]), (level) => {
        const target = withWidgetInput(level, targetId, widget.name, widget.type);
        if (!target) return level;
        return addLink(target.workflow, {
          originId,
          originSlot,
          targetId,
          targetSlot: target.slot,
        });
      });
      set(apply(workflow, next));
    },

    disconnect: (linkId) => {
      const workflow = get().workflow;
      if (!workflow) return;
      const level = levelOfId(linkId);
      const removed = inLevel(workflow, level, (target) => removeLink(target, linkId));
      const next = withoutEmptiedEntrances(workflow, level, removed);
      set({ ...apply(workflow, next), selectedLinkId: null });
    },

    disconnectLinks: (linkIds) => {
      const workflow = get().workflow;
      const first = linkIds[0];
      if (!workflow || first === undefined) return;
      const level = levelOfId(first);
      const removed = inLevel(workflow, level, (target) =>
        linkIds.reduce((current, linkId) => removeLink(current, linkId), target),
      );
      const next = withoutEmptiedEntrances(workflow, level, removed);
      set({ ...apply(workflow, next), selectedLinkId: null });
    },

    addSubgraphEntrance: (nodeId, widgetName, definitions) => {
      const workflow = get().workflow;
      const scoped = unscopedId(nodeId);
      if (!workflow || !scoped) return;
      const source = { instanceId: scoped.instanceId, innerId: scoped.innerId, widgetName };
      const next = addEntrance(workflow, source, definitions);
      if (next) set(apply(workflow, next));
    },

    removeNode: (nodeId) => get().removeNodes([nodeId]),

    removeNodes: (nodeIds) => {
      const workflow = get().workflow;
      if (!workflow) return;

      const level = sharedLevel(nodeIds);
      const next = inLevel(workflow, level, (target) =>
        removeNodesFromLevel(target, nodeIds, { outer: level === null }),
      );
      const removed = new Set(nodeIds);
      const selected = get().selectedNodeIds;
      const kept = selected.filter((id) => !removed.has(id));
      set({
        ...apply(workflow, next),
        selectedNodeIds: keptSelection(selected, kept),
      });
    },
  };
};

function withoutEmptiedEntrances(
  before: Workflow,
  level: NodeId | null,
  after: Workflow,
): Workflow {
  if (level === null || after === before) return after;
  const old = instanceDefinition(before, level);
  const now = instanceDefinition(after, level);
  if (!old || !now) return after;
  return removeEntrances(after, old.id, emptiedEntrances(old, now), old);
}
