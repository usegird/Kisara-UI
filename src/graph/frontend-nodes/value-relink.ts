import { appliesValue, valueNamesOf } from '@/graph/frontend-nodes/frontend-nodes';
import {
  firstTargetOf,
  type FirstTarget,
  type LevelIndex,
} from '@/graph/frontend-nodes/value-definition';
import { valueTypeOf } from '@/graph/frontend-nodes/value-link';
import { targetValueOf } from '@/graph/frontend-nodes/value-target';
import { linkIndex } from '@/graph/link-read';
import { subgraphMap } from '@/graph/subgraph';
import {
  nodeOutputs,
  slotTypeName,
  subgraphDefinitions,
  type NodeDefinitionMap,
  type SubgraphDefinition,
  type Workflow,
  type WorkflowLink,
  type WorkflowNode,
  type WorkflowNodeOutput,
} from '@/graph/types';
import { widgetValueList } from '@/graph/widgets';

const UNLINKED_TYPE = '*';

const DEFAULT_CONTROL = 'fixed';

const TRAILING_VALUES: Readonly<Record<string, readonly unknown[]>> = {
  INT: [DEFAULT_CONTROL],
  FLOAT: [DEFAULT_CONTROL],
  COMBO: [DEFAULT_CONTROL, ''],
};

const JSON_TYPES: Readonly<Record<string, string>> = {
  INT: 'number',
  FLOAT: 'number',
  STRING: 'string',
  BOOLEAN: 'boolean',
};

export function withAppliedTypes(
  before: Workflow,
  after: Workflow,
  definitions: NodeDefinitionMap,
): Workflow {
  if (!hasValueNode(after)) return after;
  const lookup: Lookup = { definitions, subgraphs: subgraphMap(after) };
  const nodes = appliedLevel(before, after, lookup);
  const previous = new Map(subgraphDefinitions(before).map((item) => [item.id, item]));
  const subgraphs = subgraphDefinitions(after);
  const nextSubgraphs = subgraphs.map((subgraph) => {
    const inner = appliedLevel(previous.get(subgraph.id), subgraph, lookup);
    return inner === subgraph.nodes ? subgraph : { ...subgraph, nodes: inner };
  });
  const changed = nextSubgraphs.some((subgraph, index) => subgraph !== subgraphs[index]);
  if (nodes === after.nodes && !changed) return after;
  return {
    ...after,
    nodes,
    ...(changed ? { definitions: { ...after.definitions, subgraphs: nextSubgraphs } } : {}),
  };
}

function hasValueNode(workflow: Workflow): boolean {
  return [workflow, ...subgraphDefinitions(workflow)].some(({ nodes }) =>
    nodes.some((node) => appliesValue(node.type)),
  );
}

interface Lookup {
  readonly definitions: NodeDefinitionMap;
  readonly subgraphs: ReadonlyMap<string, SubgraphDefinition>;
}

interface LevelSource {
  readonly nodes: WorkflowNode[];
  readonly links: readonly WorkflowLink[];
}

function appliedLevel(
  before: LevelSource | undefined,
  after: LevelSource,
  lookup: Lookup,
): WorkflowNode[] {
  if (before === after || !after.nodes.some((node) => appliesValue(node.type))) return after.nodes;
  const old: LevelIndex = { nodes: before?.nodes ?? [], links: linkIndex(before?.links ?? []) };
  const level: LevelIndex = { nodes: after.nodes, links: linkIndex(after.links) };
  const next = after.nodes.map((node) => {
    if (!appliesValue(node.type)) return node;
    const source = old.nodes.find((candidate) => candidate.id === node.id);
    const oldTarget = source === undefined ? null : firstTargetOf(old, source);
    const target = firstTargetOf(level, node);
    if (target === null) return source && oldTarget === null ? node : unlinkedNode(node);
    if (oldTarget?.node.id === target.node.id && oldTarget.slot === target.slot) return node;
    return linkedNode(node, target, oldTarget === null, lookup);
  });
  return next.some((node, index) => node !== after.nodes[index]) ? next : after.nodes;
}

function unlinkedNode(node: WorkflowNode): WorkflowNode {
  const [output, ...rest] = nodeOutputs(node);
  if (!output || (output.type === UNLINKED_TYPE && output.widget === undefined)) return node;
  const bare: WorkflowNodeOutput = {
    ...output,
    type: UNLINKED_TYPE,
    name: valueNamesOf(node.type)?.unlinkedOutput ?? output.name,
  };
  delete bare.widget;
  return { ...node, outputs: [bare, ...rest] };
}

function linkedNode(
  node: WorkflowNode,
  target: FirstTarget,
  fresh: boolean,
  lookup: Lookup,
): WorkflowNode {
  const [output, ...rest] = nodeOutputs(node);
  const type = slotTypeName(target.input.type);
  if (!output || (!fresh && slotTypeName(output.type) === type)) return node;
  const name = target.input.widget?.name ?? target.input.name;
  return {
    ...node,
    outputs: [{ ...output, type, name: type, widget: { name } }, ...rest],
    widgets_values: valuesFor(node, target, lookup),
  };
}

function valuesFor(
  node: WorkflowNode,
  target: FirstTarget,
  { definitions, subgraphs }: Lookup,
): readonly unknown[] {
  const type = valueTypeOf(slotTypeName(target.input.type)) ?? '';
  const trailing = TRAILING_VALUES[type] ?? [];
  const values = widgetValueList(node);
  if (values.length > 0 && typeof values[0] === JSON_TYPES[type]) {
    return values.length === trailing.length + 1 ? values : [values[0], ...trailing];
  }
  const own = targetValueOf(target, subgraphs, definitions);
  return own === undefined ? [] : [own, ...trailing];
}
