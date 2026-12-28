import { inLevel } from '@/graph/level-edit';
import { linkIndex } from '@/graph/link-read';
import { canConnect } from '@/graph/link-types';
import { addLink, removeLink, withWidgetInput } from '@/graph/links';
import type { NodeRow } from '@/graph/rows';
import { sharedLevel } from '@/graph/subgraph-level';
import type { NodeId, Workflow } from '@/graph/types';
import type { EditHandler } from '@/graph/workflow-edit/edit-nodes';
import { targetNodeOf, targetOutputOf, targetRowOf } from '@/graph/workflow-edit/edit-target';
import { EditError, type EditOperation } from '@/graph/workflow-edit/edit-types';
import { nodeRefOf } from '@/graph/workflow-edit/node-ref';

export const connectEdit: EditHandler = (draft, operation, definitions) => {
  needsConnectFields(operation);
  const origin = targetNodeOf(draft, definitions, operation.from, 'from');
  const target = targetNodeOf(draft, definitions, operation.node);
  const originSlot = targetOutputOf(origin.node, operation.output);
  const row = targetRowOf(target, definitions, operation.input);
  if (sharedLevel([origin.id, target.id]) === undefined) throw new EditError('crosses_subgraph');
  keepsEntrance(row);
  if (row.inputSlot === null && !row.linkable) throw new EditError('type_mismatch', row.name);
  if (isUpstream(target.level, target.id, origin.id)) throw new EditError('makes_cycle');

  const type = row.slotType ?? row.type;
  const field = row.inputSlot === null ? { slot: -1, widgetType: type } : { slot: row.inputSlot };
  const from = { nodeId: origin.id, slot: originSlot };
  if (!canConnect(draft.workflow, from, { nodeId: target.id, ...field })) {
    throw new EditError('type_mismatch', `${row.name}: ${type}`);
  }
  const workflow = inLevel(draft.workflow, target.levelId, (level) => {
    const ready =
      row.inputSlot === null
        ? withWidgetInput(level, target.id, row.widgetName, type)
        : { workflow: level, slot: row.inputSlot };
    if (ready === null) return level;
    return addLink(ready.workflow, {
      originId: origin.id,
      originSlot,
      targetId: target.id,
      targetSlot: ready.slot,
    });
  });
  return { workflow, node: nodeRefOf(target.id) };
};

function needsConnectFields({ from, output, node, input }: EditOperation): void {
  const missing = Object.entries({ from, output, node, input })
    .filter(([, value]) => !value)
    .map(([name]) => name);
  if (missing.length > 0) throw new EditError('missing_field', missing.join(', '));
}

export const disconnectEdit: EditHandler = (draft, operation, definitions) => {
  const target = targetNodeOf(draft, definitions, operation.node);
  const row = targetRowOf(target, definitions, operation.input);
  keepsEntrance(row);
  const source = row.source;
  if (source === null) throw new EditError('not_linked', row.name);
  const workflow = inLevel(draft.workflow, target.levelId, (level) =>
    removeLink(level, source.linkId),
  );
  return { workflow, node: nodeRefOf(target.id) };
};

function keepsEntrance(row: NodeRow): void {
  if (row.source !== null && row.source.nodeId < 0) throw new EditError('crosses_subgraph');
}

function isUpstream(level: Workflow, from: NodeId, to: NodeId): boolean {
  const next = new Map<NodeId, NodeId[]>();
  for (const link of linkIndex(level.links).values()) {
    const list = next.get(link.originId);
    if (list === undefined) next.set(link.originId, [link.targetId]);
    else list.push(link.targetId);
  }
  const seen = new Set<NodeId>();
  const waiting = [from];
  for (let id = waiting.pop(); id !== undefined; id = waiting.pop()) {
    if (id === to) return true;
    if (seen.has(id)) continue;
    seen.add(id);
    waiting.push(...(next.get(id) ?? []));
  }
  return false;
}
