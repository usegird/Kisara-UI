import { appInputNames, writeAppOwn } from '@/graph/app-inputs';
import { ownData } from '@/graph/own-data';
import type { NodeRow } from '@/graph/rows';
import { proxyWidgets, subgraphMap } from '@/graph/subgraph';
import {
  entrySlotOf,
  fieldPathOf,
  fieldValueOf,
  type SubgraphMap,
} from '@/graph/subgraph-field-path';
import { entryWidgetsOf, outerValueOf, writeOuterValue } from '@/graph/subgraph-values';
import { cardIdOfPromptNode, type ApiPrompt } from '@/graph/to-api-prompt';
import type {
  NodeDefinitionMap,
  NodeId,
  SubgraphDefinition,
  Workflow,
  WorkflowNode,
} from '@/graph/types';
import { isRecord } from '@/lib/guards';
import { setOwn } from '@/lib/own-key';

const VALUES = 'values';

export function appValuesInUse(
  workflow: Workflow,
  values: ReadonlyMap<string, Readonly<Record<string, unknown>>>,
): ReadonlyMap<string, Readonly<Record<string, unknown>>> {
  const kept = new Map<string, Readonly<Record<string, unknown>>>();
  for (const [promptNodeId, fields] of values) {
    const cardId = cardIdOfPromptNode(promptNodeId);
    if (cardId === null) continue;

    const names = appInputNames(workflow, cardId);
    const inUse = Object.entries(fields).filter(([widgetName]) => names.has(widgetName));
    if (inUse.length > 0) kept.set(promptNodeId, Object.fromEntries(inUse));
  }
  return kept;
}

interface PlacedAppValues {
  readonly workflow: Workflow;
  readonly values: ReadonlyMap<string, Readonly<Record<string, unknown>>>;
}

export function placeAppValues(
  workflow: Workflow,
  entered: ReadonlyMap<string, Readonly<Record<string, unknown>>>,
  definitions: NodeDefinitionMap,
): PlacedAppValues {
  const inUse = appValuesInUse(workflow, entered);
  if (inUse.size === 0) return { workflow, values: inUse };

  const subgraphs = subgraphMap(workflow);
  const nodesById = new Map(workflow.nodes.map((node) => [String(node.id), node]));
  const outer = new Map<string, Readonly<Record<string, unknown>>>();
  const values = new Map<string, Record<string, unknown>>();
  for (const [key, fields] of inUse) {
    const [cardId = '', innerId] = key.split(':');
    const node = nodesById.get(cardId);
    const definition = subgraphs.get(node?.type ?? '');
    if (node === undefined || definition === undefined) {
      values.set(key, { ...fields });
    } else if (innerId === undefined) {
      outer.set(key, fields);
    } else {
      placeInnerFields(values, { node, definition, subgraphs, definitions }, innerId, fields);
    }
  }

  const nodes = workflow.nodes.map((node) => {
    const definition = subgraphs.get(node.type);
    const fields = outer.get(String(node.id));
    return definition && fields ? withOuterFields(node, definition, fields) : node;
  });
  return { workflow: { ...workflow, nodes }, values };
}

function withOuterFields(
  instance: WorkflowNode,
  definition: SubgraphDefinition,
  fields: Readonly<Record<string, unknown>>,
): WorkflowNode {
  return (definition.inputs ?? []).reduce(
    (node, io, slot) =>
      Object.hasOwn(fields, io.name)
        ? (writeOuterValue(node, definition, slot, fields[io.name]) ?? node)
        : node,
    instance,
  );
}

interface InstanceAt {
  readonly node: WorkflowNode;
  readonly definition: SubgraphDefinition;
  readonly subgraphs: SubgraphMap;
  readonly definitions: NodeDefinitionMap;
}

function placeInnerFields(
  values: Map<string, Record<string, unknown>>,
  at: InstanceAt,
  innerId: string,
  fields: Readonly<Record<string, unknown>>,
): void {
  for (const [name, value] of Object.entries(fields)) {
    const inner = at.definition.nodes.find((node) => String(node.id) === innerId);
    const widgetName = innerNameOf(at, innerId, name);
    if (inner === undefined || widgetName === null) continue;

    const start = { node: inner, name: widgetName, subgraphId: at.definition.id };
    const path = fieldPathOf(start, at.subgraphs);
    const last = path.at(-1);
    if (!last || fieldValueOf(path, at.subgraphs, at.definitions).heldBy !== 'node') continue;

    const key = [at.node.id, ...path.map((field) => field.node.id)].join(':');
    const placed = values.get(key) ?? {};
    setOwn(placed, last.name, value);
    values.set(key, placed);
  }
}

function innerNameOf(at: InstanceAt, innerId: string, name: string): string | null {
  const { node, definition, definitions } = at;
  if (proxyWidgets(node).length > 0) return name;
  const slot = entrySlotOf(definition, name);
  const widget = entryWidgetsOf(definition)[slot];
  if (!widget || String(widget.nodeId) !== innerId) return null;
  return outerValueOf(node, definition, slot, definitions) === null ? widget.name : null;
}

function isLinkRef(value: unknown): boolean {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    typeof value[0] === 'string' &&
    typeof value[1] === 'number'
  );
}

export function applyAppValues(
  prompt: ApiPrompt,
  values: ReadonlyMap<string, Readonly<Record<string, unknown>>>,
): ApiPrompt {
  if (values.size === 0) return prompt;

  const next: ApiPrompt = { ...prompt };
  for (const [promptNodeId, fields] of values) {
    const node = next[promptNodeId];
    if (!node) continue;

    const inputs = { ...node.inputs };
    let changed = false;
    for (const [widgetName, value] of Object.entries(fields)) {
      if (!(widgetName in inputs)) continue;
      if (isLinkRef(inputs[widgetName])) continue;
      setOwn(inputs, widgetName, value);
      changed = true;
    }
    if (changed) setOwn(next, promptNodeId, { ...node, inputs });
  }
  return next;
}

export function savedAppValues(workflow: Workflow): Map<string, Record<string, unknown>> {
  const values = new Map<string, Record<string, unknown>>();
  const record = ownData(workflow)?.[VALUES];
  if (!isRecord(record)) return values;

  for (const [promptNodeId, fields] of Object.entries(record)) {
    if (isRecord(fields) && Object.keys(fields).length > 0) values.set(promptNodeId, { ...fields });
  }
  return values;
}

export function withSavedAppValues(
  workflow: Workflow,
  values: ReadonlyMap<string, Readonly<Record<string, unknown>>>,
): Workflow {
  const inUse = appValuesInUse(workflow, values);
  if (inUse.size === 0 && ownData(workflow)?.[VALUES] === undefined) return workflow;

  return writeAppOwn(workflow, VALUES, inUse);
}

export function withoutSavedAppValues(workflow: Workflow): Workflow {
  if (ownData(workflow)?.[VALUES] === undefined) return workflow;

  return writeAppOwn(workflow, VALUES, new Map());
}

export function promptNodeIdFor(nodeId: NodeId, row: NodeRow): string {
  if (row.target?.kind !== 'subgraph') return String(nodeId);
  return `${nodeId}:${row.target.entryNodeId ?? row.target.innerNodeId}`;
}

export function withAppValue(
  values: ReadonlyMap<string, Readonly<Record<string, unknown>>>,
  promptNodeId: string,
  widgetName: string,
  value: unknown,
): ReadonlyMap<string, Readonly<Record<string, unknown>>> {
  const next = new Map(values);
  const fields = { ...(next.get(promptNodeId) ?? {}) };

  if (value === undefined || value === null || value === '') delete fields[widgetName];
  else setOwn(fields, widgetName, value);

  if (Object.keys(fields).length === 0) next.delete(promptNodeId);
  else next.set(promptNodeId, fields);
  return next;
}
