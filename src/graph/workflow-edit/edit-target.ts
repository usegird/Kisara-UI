import { nodeDefinitionOf } from '@/graph/frontend-nodes/value-definition';
import { linkIndex } from '@/graph/link-read';
import { nodeViewOf, type NodeRow } from '@/graph/rows';
import { subgraphMap } from '@/graph/subgraph';
import { levelOfId, subgraphLevel } from '@/graph/subgraph-level';
import {
  nodeOutputs,
  type NodeDefinition,
  type NodeDefinitionMap,
  type NodeId,
  type Workflow,
  type WorkflowNode,
} from '@/graph/types';
import { EditError, type EditCandidates, type EditDraft } from '@/graph/workflow-edit/edit-types';
import { nodeIdOfName } from '@/graph/workflow-edit/sent-names';

const MAX_CANDIDATES = 5;

export interface EditTargetNode {
  readonly id: NodeId;
  readonly levelId: NodeId | null;
  readonly level: Workflow;
  readonly node: WorkflowNode;
  readonly definition: NodeDefinition | undefined;
}

export function targetNodeOf(
  draft: EditDraft,
  definitions: NodeDefinitionMap,
  ref: string | undefined,
  field = 'node',
): EditTargetNode {
  if (ref === undefined || ref.length === 0) throw new EditError('missing_field', field);
  const id = nodeIdOfName(draft, ref);
  const found = id === null ? null : findTargetNode(draft.workflow, definitions, id);
  if (found === null) throw new EditError('unknown_node', ref);
  return found;
}

export function findTargetNode(
  workflow: Workflow,
  definitions: NodeDefinitionMap,
  id: NodeId,
): EditTargetNode | null {
  const levelId = levelOfId(id);
  const level = levelId === null ? workflow : subgraphLevel(workflow, levelId);
  const node = level?.nodes.find((candidate) => candidate.id === id);
  if (!level || !node) return null;
  const index = {
    nodes: level.nodes,
    links: linkIndex(level.links),
    subgraphs: subgraphMap(level),
  };
  return { id, levelId, level, node, definition: nodeDefinitionOf(definitions, index, node) };
}

export function rowsOf(
  target: Pick<EditTargetNode, 'level' | 'id'>,
  definitions: NodeDefinitionMap,
): readonly NodeRow[] {
  return nodeViewOf(target.level, definitions, target.id)?.rows ?? [];
}

export function targetRowOf(
  target: EditTargetNode,
  definitions: NodeDefinitionMap,
  name: string | undefined,
): NodeRow {
  if (name === undefined || name.length === 0) throw new EditError('missing_field', 'input');
  const rows = rowsOf(target, definitions);
  const exact = rows.find((row) => row.name === name);
  if (exact) return exact;
  const named = rows.filter((row) => row.widgetName === name);
  const only = named.length === 1 ? named[0] : undefined;
  if (only) return only;
  throw new EditError('unknown_input', name, {
    kind: 'definition',
    names: closestNames(
      name,
      rows.map((row) => row.name),
    ),
  });
}

export function outputNamesOf(node: WorkflowNode): string[] {
  const names = nodeOutputs(node).map((output) => output.name);
  return names.map((name, slot) =>
    names.filter((other) => other === name).length > 1 ? `${name}#${String(slot)}` : name,
  );
}

export function targetOutputOf(node: WorkflowNode, name: string | undefined): number {
  const names = outputNamesOf(node);
  if ((name === undefined || name.length === 0) && names.length === 1) return 0;
  if (name === undefined || name.length === 0) throw new EditError('missing_field', 'output');
  const slot = names.indexOf(name);
  if (slot >= 0) return slot;
  throw new EditError('unknown_output', name, {
    kind: 'definition',
    names: closestNames(name, names),
  });
}

export function closestNames(name: string, names: readonly string[]): string[] {
  const wanted = name.toLowerCase();
  const near = names.filter((candidate) => {
    const lower = candidate.toLowerCase();
    return lower.includes(wanted) || (lower.length > 0 && wanted.includes(lower));
  });
  const rest = names.filter((candidate) => !near.includes(candidate));
  return [...near, ...rest].slice(0, MAX_CANDIDATES);
}

export function candidatesOf(
  kind: EditCandidates['kind'],
  name: string,
  names: readonly string[],
): EditCandidates | undefined {
  const near = closestNames(name, names);
  return near.length === 0 ? undefined : { kind, names: near };
}
