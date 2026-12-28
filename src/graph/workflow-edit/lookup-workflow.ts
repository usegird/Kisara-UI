import { appInputOrder } from '@/graph/app-input-order';
import { promptNodeIdFor } from '@/graph/app-input-values';
import { isCardNode, passesThrough } from '@/graph/frontend-nodes/frontend-nodes';
import { groupKeyAt, groupLabelAt, groupMembership, workflowGroups } from '@/graph/groups';
import { linkIndex } from '@/graph/link-read';
import { savedPackOf } from '@/graph/node-packs';
import { orderedNodeIds } from '@/graph/order';
import type { NodeRow } from '@/graph/rows';
import { subgraphMap } from '@/graph/subgraph';
import { innerGroupKey } from '@/graph/subgraph-display';
import { subgraphLevel } from '@/graph/subgraph-level';
import {
  NODE_MODE,
  nodeInputs,
  nodeMode,
  type NodeDefinitionMap,
  type NodeId,
  type ResolvedLink,
  type Workflow,
  type WorkflowNode,
} from '@/graph/types';
import type { CardNumbers } from '@/graph/workflow-edit/card-numbers';
import { findTargetNode, outputNamesOf, rowsOf } from '@/graph/workflow-edit/edit-target';
import type { EditDraft } from '@/graph/workflow-edit/edit-types';
import type { ResultPart } from '@/graph/workflow-edit/result-pack';
import { nodeIdOfName, sentNameOf, sentNamesOf } from '@/graph/workflow-edit/sent-names';
import { isRecord, isUnknownArray } from '@/lib/guards';

const VALUE_HEAD = 80;

export interface WorkflowLookup {
  readonly draft: EditDraft;
  readonly definitions: NodeDefinitionMap;
  readonly showsText: boolean;
  readonly textLength?: number | undefined;
}

export function workflowPart(at: WorkflowLookup, refs: readonly string[]): ResultPart {
  if (refs.length === 0) return overviewPart(at);
  return detailPart(
    at,
    refs.map((name) => ({ name, id: nodeIdOfName(at.draft, name) })),
  );
}

function overviewPart(at: WorkflowLookup): ResultPart {
  const { workflow } = at.draft;
  const names = sentNamesOf(at.draft);
  const byId = new Map(cardsIn(workflow).map((node) => [node.id, node]));
  const nodes = orderedNodeIds(workflow).flatMap((id) => byId.get(id) ?? []);
  const groups = workflowGroups(workflow).map((_, index) => {
    const { key, title } = groupLabelAt(workflow, index);
    return { group: key, title };
  });
  const appInputs = appInputOrder(workflow).map(
    ({ nodeId, widgetName }) => `${sentNameOf(names, nodeId)}/${widgetName}`,
  );
  return {
    head: {
      kind: 'workflow',
      count: nodes.length,
      ...(groups.length > 0 ? { groups } : {}),
      ...(appInputs.length > 0 ? { appInputs } : {}),
      ...(nodes.length === 0 ? { note: 'The workflow is empty.' } : {}),
    },
    listKey: 'nodes',
    items: nodes.map((node) => ({
      ...identityOf(names, workflow, node, null),
      ...linksOf(names, workflow, node),
      ...valuesOf(at, node.id, true),
    })),
  };
}

interface NamedNode {
  readonly name: string;
  readonly id: NodeId | null;
}

function detailPart(at: WorkflowLookup, wanted: readonly NamedNode[]): ResultPart {
  const { workflow } = at.draft;
  const names = sentNamesOf(at.draft);
  const items = wanted.map(({ name, id }) => {
    const target = id === null ? null : findTargetNode(workflow, at.definitions, id);
    if (target === null) return { node: name, error: 'unknown_node' };
    const savedWith = savedPackOf(target.node);
    return {
      ...identityOf(names, target.level, target.node, target.levelId),
      ...(savedWith === null ? {} : { savedWith }),
      ...linksOf(names, target.level, target.node),
      outputs: outputNamesOf(target.node),
      openInputs: rowsOf(target, at.definitions)
        .filter((row) => row.kind === 'socket')
        .map((row) => `${row.name} (${row.type})`),
      ...valuesOf(at, target.id, false),
      ...innerNodesOf(at.draft.workflow, names, target.node, target.levelId),
    };
  });
  return { head: { kind: 'workflow' }, listKey: 'nodes', items };
}

function identityOf(
  names: CardNumbers,
  level: Workflow,
  node: WorkflowNode,
  levelId: NodeId | null,
): Record<string, unknown> {
  const mode = nodeMode(node);
  const subgraph = subgraphMap(level).get(node.type);
  const group = groupMembership(level).get(node.id);
  const key = group === undefined ? null : groupKeyAt(level, group);
  return {
    node: sentNameOf(names, node.id),
    ...(subgraph === undefined ? { class: node.type } : { subgraph: subgraph.name }),
    ...(typeof node.title === 'string' && node.title.length > 0 ? { title: node.title } : {}),
    ...(mode === NODE_MODE.mute ? { mode: 'mute' } : {}),
    ...(mode === NODE_MODE.bypass ? { mode: 'bypass' } : {}),
    ...(key === null ? {} : { group: levelId === null ? key : innerGroupKey(levelId, key) }),
  };
}

function cardsIn(level: Workflow): WorkflowNode[] {
  return level.nodes.filter((node) => isCardNode(node.type));
}

function linksOf(names: CardNumbers, level: Workflow, node: WorkflowNode): Record<string, unknown> {
  const index = linkIndex(level.links);
  const links = nodeInputs(node).flatMap((input): [string, string][] => {
    const link = sourceLink(level, index, input.link);
    if (link === null) return [];
    if (link.originId < 0) return [[input.name, 'subgraph input']];
    const origin = level.nodes.find((candidate) => candidate.id === link.originId);
    const output = origin ? outputNamesOf(origin)[link.originSlot] : undefined;
    return [
      [input.name, `${sentNameOf(names, link.originId)}/${output ?? String(link.originSlot)}`],
    ];
  });
  return links.length === 0 ? {} : { links: Object.fromEntries(links) };
}

function sourceLink(
  level: Workflow,
  index: ReadonlyMap<number, ResolvedLink>,
  linkId: number | null,
): ResolvedLink | null {
  const seen = new Set<number>();
  let next = linkId;
  while (next !== null && !seen.has(next)) {
    seen.add(next);
    const link = index.get(next);
    if (link === undefined) return null;
    const origin = level.nodes.find((candidate) => candidate.id === link.originId);
    if (origin === undefined || !passesThrough(origin.type)) return link;
    next = nodeInputs(origin)[link.originSlot]?.link ?? null;
  }
  return null;
}

function valuesOf(at: WorkflowLookup, id: NodeId, brief: boolean): Record<string, unknown> {
  const target = findTargetNode(at.draft.workflow, at.definitions, id);
  if (target === null) return {};
  const shown: [string, unknown][] = [];
  const hiddenTexts: string[] = [];
  for (const row of rowsOf(target, at.definitions)) {
    if (row.kind !== 'widget') continue;
    const value = shownValue(at, id, row);
    if (!at.showsText && isLongText(row, value)) hiddenTexts.push(row.name);
    else shown.push([row.name, brief ? headOf(value, at.textLength ?? VALUE_HEAD) : value]);
  }
  return {
    ...(shown.length === 0 ? {} : { values: Object.fromEntries(shown) }),
    ...(hiddenTexts.length === 0 ? {} : { hiddenTexts }),
  };
}

function isLongText(row: NodeRow, value: unknown): boolean {
  return (row.multiline && value !== '' && value !== undefined) || hasLineBreak(value);
}

function hasLineBreak(value: unknown): boolean {
  if (typeof value === 'string') return value.includes('\n');
  if (isUnknownArray(value)) return value.some(hasLineBreak);
  return isRecord(value) && Object.values(value).some(hasLineBreak);
}

function shownValue(at: WorkflowLookup, id: NodeId, row: NodeRow): unknown {
  if (!row.appInput) return row.value;
  return at.draft.values.get(promptNodeIdFor(id, row))?.[row.widgetName] ?? row.value;
}

function headOf(value: unknown, length: number): unknown {
  return typeof value === 'string' && value.length > length ? `${value.slice(0, length)}…` : value;
}

function innerNodesOf(
  workflow: Workflow,
  names: CardNumbers,
  node: WorkflowNode,
  levelId: NodeId | null,
): Record<string, unknown> {
  if (levelId !== null) return {};
  const inner = subgraphLevel(workflow, node.id);
  if (!inner) return {};
  return {
    inner: cardsIn(inner).map((candidate) => ({
      node: sentNameOf(names, candidate.id),
      class: candidate.type,
      ...(typeof candidate.title === 'string' ? { title: candidate.title } : {}),
    })),
  };
}

export function changedLinks(before: Workflow, draft: EditDraft): Record<string, unknown>[] {
  const names = sentNamesOf(draft);
  const known = new Map(before.nodes.map((node) => [node.id, node]));
  return cardsIn(draft.workflow).flatMap((node) => {
    const old = known.get(node.id);
    const links = linksOf(names, draft.workflow, node);
    if (old && JSON.stringify(linksOf(names, before, old)) === JSON.stringify(links)) return [];
    return [{ node: sentNameOf(names, node.id), class: node.type, ...links }];
  });
}

export function wholeWorkflow(at: WorkflowLookup): Record<string, unknown> {
  const { workflow } = at.draft;
  const outer = new Set(cardsIn(workflow).map((node) => node.id));
  const wanted = orderedNodeIds(workflow)
    .filter((id) => outer.has(id))
    .flatMap((id) => {
      const level = subgraphLevel(workflow, id);
      return [id, ...(level === null ? [] : cardsIn(level).map((node) => node.id))];
    })
    .map((id) => ({ name: '', id }));
  return { ...overviewPart(at).head, nodes: detailPart(at, wanted).items };
}

export function classOfRef(draft: EditDraft, ref: string): readonly string[] {
  const id = nodeIdOfName(draft, ref);
  if (id === null) return [];
  const outer = draft.workflow.nodes.find((node) => node.id === id);
  const inner = outer ? subgraphLevel(draft.workflow, id) : null;
  if (inner) return inner.nodes.map((node) => node.type);
  if (outer) return [outer.type];
  const match = findTargetNode(draft.workflow, new Map(), id);
  return match === null ? [] : [match.node.type];
}
