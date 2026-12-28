import { appInputOrder } from '@/graph/app-input-order';
import { promptNodeIdFor } from '@/graph/app-input-values';
import { appInputHeights, appInputSpanKey, appInputSpans } from '@/graph/app-inputs';
import { groupLabelAt, workflowGroups } from '@/graph/groups';
import { linkIndex } from '@/graph/link-read';
import { orderedNodeIds } from '@/graph/order';
import type { NodeRow } from '@/graph/rows';
import { instanceDefinition, subgraphLevel } from '@/graph/subgraph-level';
import {
  nodeInputs,
  type NodeDefinitionMap,
  type NodeId,
  type Workflow,
  type WorkflowNode,
} from '@/graph/types';
import { outputNamesOf, rowsOf } from '@/graph/workflow-edit/edit-target';
import type { AppInputValues } from '@/graph/workflow-edit/edit-types';
import { steadyItems } from '@/lib/steady-items';

export type ChangeKind = 'added' | 'changed' | 'removed';

export interface ProposalSide {
  readonly workflow: Workflow;
  readonly values: AppInputValues;
}

export interface RowSide {
  readonly origin: { readonly nodeId: NodeId; readonly slot: number } | null;
  readonly text: string;
}

export interface RowChange {
  readonly input: string;
  readonly from: RowSide;
  readonly to: RowSide;
}

export interface AppInputChange {
  readonly kind: ChangeKind;
  readonly nodeId: NodeId;
  readonly from: string | null;
}

export interface NodeChange {
  readonly kind: ChangeKind;
  readonly moved: boolean;
  readonly rows: readonly RowChange[];
}

export interface ProposalDiff {
  readonly nodes: ReadonlyMap<NodeId, NodeChange>;
  readonly appInputs: ReadonlyMap<string, AppInputChange>;
  readonly groups: ReadonlyMap<string, ChangeKind>;
  readonly counts: Readonly<Record<ChangeKind, number>>;
}

export function proposalDiff(
  base: ProposalSide,
  next: ProposalSide,
  definitions: NodeDefinitionMap,
): ProposalDiff {
  const nodes = levelChanges(base.workflow, next.workflow, definitions);
  addInnerChanges(nodes, base.workflow, next.workflow, definitions);
  const appInputs = appInputChanges(base, next, definitions);
  const groups = groupChanges(base.workflow, next.workflow);
  const counts = { added: 0, changed: 0, removed: 0 };
  for (const { kind } of nodes.values()) counts[kind] += 1;
  for (const { kind } of appInputs.values()) counts[kind] += 1;
  for (const kind of groups.values()) counts[kind] += 1;
  counts.removed += removedGroupCount(base.workflow, next.workflow);
  return { nodes, appInputs, groups, counts };
}

function levelChanges(
  base: Workflow,
  next: Workflow,
  definitions: NodeDefinitionMap,
): Map<NodeId, NodeChange> {
  const before = new Map(base.nodes.map((node) => [node.id, node]));
  const after = new Map(next.nodes.map((node) => [node.id, node]));
  const changes = new Map<NodeId, NodeChange>();
  const baseOrder = orderedNodeIds(base).filter((id) => after.has(id));
  const nextOrder = orderedNodeIds(next).filter((id) => before.has(id));
  const steady = steadyItems(baseOrder, nextOrder);
  for (const [id, node] of after) {
    const old = before.get(id);
    if (old === undefined) {
      changes.set(id, { kind: 'added', moved: false, rows: [] });
      continue;
    }
    const moved = !steady.has(id);
    const rows =
      old === node && !changedInstance(base, next, id)
        ? []
        : rowChanges({ level: base, id }, { level: next, id }, definitions);
    const looks = old !== node && lookOf(old) !== lookOf(node);
    if (moved || looks || rows.length > 0) changes.set(id, { kind: 'changed', moved, rows });
  }
  for (const id of before.keys()) {
    if (!after.has(id)) changes.set(id, { kind: 'removed', moved: false, rows: [] });
  }
  return changes;
}

function addInnerChanges(
  changes: Map<NodeId, NodeChange>,
  base: Workflow,
  next: Workflow,
  definitions: NodeDefinitionMap,
): void {
  for (const { id } of next.nodes) {
    if (!changedInstance(base, next, id)) continue;
    const before = subgraphLevel(base, id);
    const after = subgraphLevel(next, id);
    if (!before || !after) continue;
    for (const [innerId, change] of levelChanges(before, after, definitions)) {
      if (change.kind !== 'removed') changes.set(innerId, change);
      else if (!changes.has(id)) changes.set(id, { kind: 'changed', moved: false, rows: [] });
    }
  }
}

function changedInstance(base: Workflow, next: Workflow, id: NodeId): boolean {
  const before = instanceDefinition(base, id);
  const after = instanceDefinition(next, id);
  return before !== null && after !== null && before !== after;
}

function rowChanges(
  before: { readonly level: Workflow; readonly id: NodeId },
  after: { readonly level: Workflow; readonly id: NodeId },
  definitions: NodeDefinitionMap,
): RowChange[] {
  const old = new Map(rowsOf(before, definitions).map((row) => [row.name, row]));
  return rowsOf(after, definitions).flatMap((row) => {
    const previous = old.get(row.name);
    const from = previous === undefined ? EMPTY_SIDE : rowSide(before.level, previous);
    const to = rowSide(after.level, row);
    return isSameSide(from, to) ? [] : [{ input: row.name, from, to }];
  });
}

const EMPTY_SIDE: RowSide = { origin: null, text: '' };

function rowSide(level: Workflow, row: NodeRow): RowSide {
  if (row.source === null) return { origin: null, text: valueText(row.value) };
  const link = linkIndex(level.links).get(row.source.linkId);
  const origin = level.nodes.find((node) => node.id === link?.originId);
  if (link === undefined || origin === undefined) return EMPTY_SIDE;
  const text = outputNamesOf(origin)[link.originSlot] ?? String(link.originSlot);
  return { origin: { nodeId: origin.id, slot: link.originSlot }, text };
}

function isSameSide(from: RowSide, to: RowSide): boolean {
  return (
    from.text === to.text &&
    from.origin?.nodeId === to.origin?.nodeId &&
    from.origin?.slot === to.origin?.slot
  );
}

function valueText(value: unknown): string {
  if (value === undefined || value === null) return '';
  return typeof value === 'string' ? value : (JSON.stringify(value) ?? '');
}

function lookOf(node: WorkflowNode): string {
  const linked = nodeInputs(node).filter((input) => input.link !== null).length;
  return JSON.stringify([node.title, node.mode, node.color, node.bgcolor, linked]);
}

function appInputChanges(
  base: ProposalSide,
  next: ProposalSide,
  definitions: NodeDefinitionMap,
): Map<string, AppInputChange> {
  const before = appInputFaces(base, definitions);
  const after = appInputFaces(next, definitions);
  const steady = steadyItems(
    [...before.keys()].filter((key) => after.has(key)),
    [...after.keys()].filter((key) => before.has(key)),
  );
  const changes = new Map<string, AppInputChange>();
  for (const [key, { nodeId, value, size }] of after) {
    const old = before.get(key);
    if (old === undefined) changes.set(key, { kind: 'added', nodeId, from: null });
    else if (old.value !== value || old.size !== size || !steady.has(key)) {
      changes.set(key, { kind: 'changed', nodeId, from: old.value === value ? null : old.value });
    }
  }
  for (const [key, { nodeId }] of before) {
    if (!after.has(key)) changes.set(key, { kind: 'removed', nodeId, from: null });
  }
  return changes;
}

interface AppInputFace {
  readonly nodeId: NodeId;
  readonly value: string;
  readonly size: string;
}

function appInputFaces(
  { workflow, values }: ProposalSide,
  definitions: NodeDefinitionMap,
): Map<string, AppInputFace> {
  const spans = appInputSpans(workflow);
  const heights = appInputHeights(workflow);
  return new Map(
    appInputOrder(workflow).map(({ nodeId, widgetName }) => {
      const key = appInputSpanKey(nodeId, widgetName);
      const row = rowsOf({ level: workflow, id: nodeId }, definitions).find(
        (candidate) => candidate.appInput && candidate.widgetName === widgetName,
      );
      const entered = row && values.get(promptNodeIdFor(nodeId, row))?.[widgetName];
      const size = JSON.stringify([spans.get(key), heights.get(key)]);
      return [key, { nodeId, value: valueText(entered ?? row?.value), size }];
    }),
  );
}

function groupChanges(base: Workflow, next: Workflow): Map<string, ChangeKind> {
  const before = groupFaces(base);
  const changes = new Map<string, ChangeKind>();
  for (const [key, face] of groupFaces(next)) {
    const old = before.get(key);
    if (old === undefined) changes.set(key, 'added');
    else if (old !== face) changes.set(key, 'changed');
  }
  return changes;
}

function removedGroupCount(base: Workflow, next: Workflow): number {
  const after = groupFaces(next);
  return [...groupFaces(base).keys()].filter((key) => !after.has(key)).length;
}

function groupFaces(workflow: Workflow): Map<string, string> {
  return new Map(
    workflowGroups(workflow).map((_, index) => {
      const { key, title, color } = groupLabelAt(workflow, index);
      return [key, JSON.stringify([title, color])];
    }),
  );
}
