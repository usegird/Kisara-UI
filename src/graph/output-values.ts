import { appInputNames } from '@/graph/app-inputs';
import { linkIndex } from '@/graph/link-read';
import { fieldPathOf, fieldValueOf } from '@/graph/subgraph-field-path';
import { openSubgraphIds, unscopedId } from '@/graph/subgraph-level';
import { entryWidgetsOf, outerValueOf, valueIndexOf } from '@/graph/subgraph-values';
import {
  NODE_MODE,
  nodeInputs,
  nodeOutputs,
  slotTypeName,
  subgraphDefinitions,
  type NodeDefinitionMap,
  type NodeId,
  type SubgraphDefinition,
  type Workflow,
  type WorkflowNode,
} from '@/graph/types';
import {
  summarizeValues,
  valuePartOf,
  withAppRef,
  type AppValueRef,
  type ValuePart,
} from '@/graph/widget-summary';
import { widgetValueList } from '@/graph/widgets';

const ANY_TYPE = '*';

function matchesOutput(inputType: string, outputType: string): boolean {
  return inputType === outputType || inputType === ANY_TYPE || outputType === ANY_TYPE;
}

export type OutputValueResolver = (nodeId: NodeId, slot: number) => readonly ValuePart[];

export function joinValues(values: readonly ValuePart[]): string {
  return values.map((part) => part.text).join(', ');
}

export function createOutputValues(
  workflow: Workflow,
  definitions: NodeDefinitionMap,
): OutputValueResolver {
  const byId = new Map(workflow.nodes.map((node) => [node.id, node]));
  const links = linkIndex(workflow.links);
  const cache = new Map<string, readonly ValuePart[]>();
  const subgraphs = new Map(subgraphDefinitions(workflow).map((sub) => [sub.id, sub]));
  const open = new Set(openSubgraphIds(workflow));

  const entryOf = (node: WorkflowNode, slot: number) => {
    const definition = open.has(node.id) ? subgraphs.get(node.type) : undefined;
    const io = definition?.inputs?.[slot];
    if (definition === undefined || io === undefined) return null;
    const input = nodeInputs(node).find((candidate) => candidate.name === io.name);
    const source = input?.link == null ? undefined : links.get(input.link);
    if (source) return { source, values: [] };
    const value = entryValueOf(node, definition, slot, { subgraphs, definitions });
    const app = entryAppRef({ workflow, definitions }, node, definition, slot);
    const part = valuePartOf(io.label ?? io.name, value, node.mode === NODE_MODE.bypass);
    return {
      source: null,
      values: value === undefined && app === undefined ? [] : [withAppRef(part, app)],
    };
  };

  const upstream = (node: WorkflowNode, outputType: string) => {
    for (const input of nodeInputs(node)) {
      if (input.link === null || input.link === undefined) continue;
      if (!matchesOutput(slotTypeName(input.type), outputType)) continue;

      const link = links.get(input.link);
      if (link) return link;
    }
    return null;
  };

  const resolve = (nodeId: NodeId, slot: number, seen: Set<string>): readonly ValuePart[] => {
    const key = `${nodeId}:${slot}`;
    const cached = cache.get(key);
    if (cached !== undefined) return cached;
    if (seen.has(key)) return [];

    seen.add(key);
    const node = byId.get(nodeId);
    if (!node) return [];

    const entry = entryOf(node, slot);
    if (entry !== null) {
      const values = entry.source
        ? resolve(entry.source.originId, entry.source.originSlot, seen)
        : entry.values;
      cache.set(key, values);
      return values;
    }

    const own = summarizeValues(
      node,
      definitions.get(node.type),
      appRefs(workflow, node, subgraphs.get(node.type), definitions),
    );
    const outputType = slotTypeName(nodeOutputs(node)[slot]?.type ?? ANY_TYPE);
    const source = upstream(node, outputType);

    const inherited = source ? resolve(source.originId, source.originSlot, seen) : [];
    const values = [...inherited, ...own];

    cache.set(key, values);
    return values;
  };

  return (nodeId, slot) => {
    try {
      return resolve(nodeId, slot, new Set());
    } catch {
      return [];
    }
  };
}

function appRefs(
  workflow: Workflow,
  node: WorkflowNode,
  definition: SubgraphDefinition | undefined,
  definitions: NodeDefinitionMap,
): (name: string | null, index: number) => AppValueRef | undefined {
  if (definition !== undefined) {
    const byIndex = new Map<number, AppValueRef>();
    const widgets = entryWidgetsOf(definition);
    const { length } = widgetValueList(node);
    widgets.forEach((_, slot) => {
      const index = valueIndexOf(widgets, slot, length);
      const app = entryAppRef({ workflow, definitions }, node, definition, slot);
      if (index !== null && app !== undefined) byIndex.set(index, { ...app, label: null });
    });
    return (_, index) => byIndex.get(index);
  }

  const names = appInputNames(workflow, node.id);
  const inner = unscopedId(node.id);
  const promptNodeId =
    inner === null ? String(node.id) : `${String(inner.instanceId)}:${String(inner.innerId)}`;
  return (name) =>
    name === null || !names.has(name) || isLinked(node, name)
      ? undefined
      : { promptNodeId, widgetName: name, label: name };
}

function entryAppRef(
  {
    workflow,
    definitions,
  }: { readonly workflow: Workflow; readonly definitions: NodeDefinitionMap },
  instance: WorkflowNode,
  definition: SubgraphDefinition,
  slot: number,
): AppValueRef | undefined {
  const io = definition.inputs?.[slot];
  const widget = entryWidgetsOf(definition)[slot];
  if (io === undefined || !widget || isLinked(instance, io.name)) return undefined;
  if (!appInputNames(workflow, instance.id).has(io.name)) return undefined;
  const outer = outerValueOf(instance, definition, slot, definitions);
  if (outer?.kind === 'unresolved') return undefined;
  const id = String(instance.id);
  return {
    promptNodeId: outer === null ? `${id}:${String(widget.nodeId)}` : id,
    widgetName: io.name,
    label: io.label ?? io.name,
  };
}

function isLinked(node: WorkflowNode, inputName: string): boolean {
  return nodeInputs(node).find((input) => input.name === inputName)?.link != null;
}

function entryValueOf(
  instance: WorkflowNode,
  definition: SubgraphDefinition,
  slot: number,
  at: {
    readonly subgraphs: ReadonlyMap<string, SubgraphDefinition>;
    readonly definitions: NodeDefinitionMap;
  },
): unknown {
  const name = definition.inputs?.[slot]?.name;
  if (name === undefined || !entryWidgetsOf(definition)[slot]) return undefined;
  const path = fieldPathOf({ node: instance, name, subgraphId: null }, at.subgraphs);
  return fieldValueOf(path, at.subgraphs, at.definitions).value;
}
