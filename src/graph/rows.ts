import { fixedLayoutOf } from '@/graph/fixed-layout';
import {
  definitionOf,
  isCardNode,
  isFrontendNode,
  unknownKindOf,
  type UnknownNodeKind,
} from '@/graph/frontend-nodes/frontend-nodes';
import { borrowedSourceOf, nodeDefinitionOf } from '@/graph/frontend-nodes/value-definition';
import { linkIndex } from '@/graph/link-read';
import { outputsOf, rowsForNode, rowsForUnknown, type RowContext } from '@/graph/node-rows';
import { orderedNodeIds } from '@/graph/order';
import { createOutputValues } from '@/graph/output-values';
import type { NodeRow } from '@/graph/row-types';
import { subgraphMap } from '@/graph/subgraph';
import { rowsForSubgraph } from '@/graph/subgraph-rows';
import {
  nodeInputs,
  nodeMode,
  nodeOutputs,
  type NodeDefinitionMap,
  type NodeId,
  type Workflow,
  type WorkflowNode,
} from '@/graph/types';
import { summarizeValues, type ValuePart } from '@/graph/widget-summary';
import { resolveWidgetValues } from '@/graph/widgets';
import { t } from '@/i18n';
import { paintableColor } from '@/lib/color';
import { messageOf, reportFault } from '@/lib/fault';
import { isRecord } from '@/lib/guards';

export type { NodeRow, NodeRowKind, RowSource, RowTarget } from '@/graph/row-types';

type NodeViewKind = 'node' | 'subgraph' | 'unknown';

export interface NodeOutputView {
  readonly name: string;
  readonly type: string;
  readonly values: readonly ValuePart[];
  readonly used: boolean;
}

export interface NodeView {
  readonly id: NodeId;
  readonly kind: NodeViewKind;
  readonly index: string | null;
  readonly displayName: string;
  readonly comment: string;
  readonly classType: string;
  readonly rows: readonly NodeRow[];
  readonly outputs: readonly NodeOutputView[];
  readonly mode: number;
  readonly unresolved: boolean;
  readonly values: readonly ValuePart[];
  readonly linked: boolean;
  readonly collapsed: boolean;
  readonly color?: string | null | undefined;
  readonly bgcolor?: string | null | undefined;
  readonly broken?: string | undefined;
  readonly unknownKind?: UnknownNodeKind | undefined;
}

function hasLinks(node: WorkflowNode): boolean {
  const inputs = nodeInputs(node).some((input) => input.link !== null && input.link !== undefined);
  const outputs = nodeOutputs(node).some((output) => (output.links ?? []).length > 0);
  return inputs || outputs;
}

function collapsedOf(node: WorkflowNode): boolean {
  const flags = node.flags;
  return isRecord(flags) && flags.collapsed === true;
}

function buildNodeView(context: RowContext, node: WorkflowNode): NodeView {
  const mode = nodeMode(node);
  const collapsed = collapsedOf(node);
  const color = paintableColor(node.color);
  const bgcolor = paintableColor(node.bgcolor);
  const comment = typeof node.title === 'string' ? node.title : '';
  const subgraph = context.subgraphs.get(node.type);

  if (subgraph) {
    return {
      id: node.id,
      kind: 'subgraph',
      values: summarizeValues(node, context.definitions.get(node.type)),
      linked: true,
      index: context.numbers.get(node.id) ?? null,
      displayName: subgraph.name,
      comment,
      classType: node.type,
      rows: rowsForSubgraph(context, node, subgraph),
      outputs: outputsOf(context, node, undefined),
      mode,
      collapsed,
      color,
      bgcolor,
      unresolved: false,
    };
  }

  const { subgraphs, links } = context;
  const level = { nodes: context.workflow.nodes, links, subgraphs };
  const definition = nodeDefinitionOf(context.definitions, level, node);
  if (!definition) {
    return {
      id: node.id,
      kind: 'unknown',
      unknownKind: isFrontendNode(node.type) ? undefined : unknownKindOf(node),
      values: summarizeValues(node, context.definitions.get(node.type)),
      linked: hasLinks(node),
      index: context.numbers.get(node.id) ?? null,
      displayName: node.type,
      comment,
      classType: node.type,
      rows: rowsForUnknown(context, node),
      outputs: outputsOf(context, node, undefined),
      mode,
      collapsed,
      color,
      bgcolor,
      unresolved: true,
    };
  }

  return {
    id: node.id,
    kind: 'node',
    values: summarizeValues(node, definition),
    linked: true,
    index: context.numbers.get(node.id) ?? null,
    displayName: definition.displayName,
    comment,
    classType: node.type,
    rows: rowsForNode(context, node, definition, borrowedSourceOf(level, node)),
    outputs: outputsOf(context, node, definition),
    mode,
    collapsed,
    color,
    bgcolor,
    unresolved: !resolveWidgetValues(node, definition).ok,
  };
}

export interface BuildNodeViewsOptions {
  readonly showControlNodes?: boolean;
  readonly showUnlinkedNodes?: boolean;
  readonly hiddenCandidates?: ReadonlySet<NodeId> | undefined;
}

export function unlinkedNodeIds(workflow: Workflow): ReadonlySet<NodeId> {
  return new Set(workflow.nodes.filter((node) => !hasLinks(node)).map((node) => node.id));
}

type HideableNodeKind = 'control' | 'unlinked';

function hideableKindOf(
  node: WorkflowNode,
  context: Pick<RowContext, 'definitions' | 'subgraphs'>,
): HideableNodeKind | null {
  if (hasLinks(node)) return null;

  const known =
    context.subgraphs.has(node.type) ||
    isFrontendNode(node.type) ||
    definitionOf(context.definitions, node.type) !== undefined;
  return known ? 'unlinked' : 'control';
}

function cardNodes(workflow: Workflow, byId: ReadonlyMap<NodeId, WorkflowNode>): WorkflowNode[] {
  return orderedNodeIds(workflow)
    .map((id) => byId.get(id))
    .filter((node): node is WorkflowNode => node !== undefined)
    .filter((node) => isCardNode(node.type));
}

function cardNumbers(
  workflow: Workflow,
  nodes: readonly WorkflowNode[],
): ReadonlyMap<NodeId, string> {
  const fixed = fixedLayoutOf(workflow);
  if (fixed) return fixed.numbers;
  const numbers = new Map<NodeId, string>();
  for (const node of nodes) {
    numbers.set(node.id, String(numbers.size + 1));
  }
  return numbers;
}

export function compareCardNumbers(a: string | null, b: string | null): number {
  if (a === null || b === null) return a === b ? 0 : a === null ? 1 : -1;
  const left = a.split('.').map(Number);
  const right = b.split('.').map(Number);
  for (let at = 0; at < Math.max(left.length, right.length); at++) {
    const diff = (left[at] ?? -1) - (right[at] ?? -1);
    if (diff !== 0) return diff;
  }
  return 0;
}

export function cardLabels(
  workflow: Workflow,
  definitions: NodeDefinitionMap,
): Map<NodeId, string> {
  const byId = new Map(workflow.nodes.map((node) => [node.id, node]));
  const subgraphs = subgraphMap(workflow);
  const nodes = cardNodes(workflow, byId);
  const numbers = cardNumbers(workflow, nodes);
  const labels = new Map<NodeId, string>();

  for (const node of nodes) {
    const index = numbers.get(node.id);
    if (index === undefined) continue;
    const comment = typeof node.title === 'string' ? node.title : '';
    const name =
      comment.length > 0
        ? comment
        : (subgraphs.get(node.type)?.name ?? definitions.get(node.type)?.displayName ?? node.type);
    labels.set(node.id, `${index} ${name}`);
  }
  return labels;
}

export function buildNodeViews(
  workflow: Workflow,
  definitions: NodeDefinitionMap,
  options: BuildNodeViewsOptions = {},
): NodeView[] {
  const byId = new Map(workflow.nodes.map((node) => [node.id, node]));
  const subgraphs = subgraphMap(workflow);

  const all = cardNodes(workflow, byId);
  const numbers = cardNumbers(workflow, all);

  const ordered = all.filter((node) => {
    if (options.hiddenCandidates && !options.hiddenCandidates.has(node.id)) return true;
    let kind: HideableNodeKind | null;
    try {
      kind = hideableKindOf(node, { definitions, subgraphs });
    } catch {
      return true;
    }
    if (kind === 'control') return options.showControlNodes === true;
    if (kind === 'unlinked') return options.showUnlinkedNodes === true;
    return true;
  });

  const context: RowContext = {
    workflow,
    definitions,
    subgraphs,
    links: linkIndex(workflow.links),
    outputValue: createOutputValues(workflow, definitions),
    numbers,
  };

  return ordered.map((node) => {
    try {
      return buildNodeView(context, node);
    } catch (error) {
      reportFault(
        t('fault.where.nodeRows', { id: String(node.id), type: String(node.type) }),
        error,
      );
      return brokenView(node, context.numbers.get(node.id) ?? null, messageOf(error));
    }
  });
}

export function nodeViewOf(
  workflow: Workflow,
  definitions: NodeDefinitionMap,
  nodeId: NodeId,
): NodeView | null {
  const node = workflow.nodes.find((candidate) => candidate.id === nodeId);
  if (!node) return null;
  const context: RowContext = {
    workflow,
    definitions,
    subgraphs: subgraphMap(workflow),
    links: linkIndex(workflow.links),
    outputValue: createOutputValues(workflow, definitions),
    numbers: new Map(),
  };
  try {
    return buildNodeView(context, node);
  } catch (error) {
    return brokenView(node, null, messageOf(error));
  }
}

function brokenView(node: WorkflowNode, index: string | null, reason: string): NodeView {
  const classType = String(node.type);
  return {
    id: node.id,
    kind: 'unknown',
    index,
    displayName: classType,
    comment: typeof node.title === 'string' ? node.title : '',
    classType,
    rows: [],
    outputs: [],
    mode: nodeMode(node),
    unresolved: true,
    values: [],
    linked: true,
    collapsed: false,
    broken: reason,
  };
}
