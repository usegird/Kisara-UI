import { proxyWidgets } from '@/graph/subgraph';
import { entryWidgetsOf, outerValueOf } from '@/graph/subgraph-values';
import type { NodeDefinitionMap, NodeId, SubgraphDefinition, WorkflowNode } from '@/graph/types';
import { resolveWidgetValues } from '@/graph/widgets';

export type SubgraphMap = ReadonlyMap<string, SubgraphDefinition>;

export interface PathField {
  readonly node: WorkflowNode;
  readonly name: string;
  readonly subgraphId: string | null;
}

export interface FieldValue {
  readonly value: unknown;
  readonly heldBy: 'node' | 'instance' | 'unknown';
}

export function fieldPathOf(start: PathField, subgraphs: SubgraphMap): PathField[] {
  const path = [start];
  const seen = new Set<string>();
  for (let field = path[0]; field !== undefined; field = path.at(-1)) {
    const subgraph = subgraphs.get(field.node.type);
    if (!subgraph || seen.has(subgraph.id)) break;
    seen.add(subgraph.id);
    const inner = innerFieldOf(field, subgraph);
    const node = subgraph.nodes.find((candidate) => candidate.id === inner?.nodeId);
    if (!inner || !node) break;
    path.push({ node, name: inner.name, subgraphId: subgraph.id });
  }
  return path;
}

export function fieldValueOf(
  path: readonly PathField[],
  subgraphs: SubgraphMap,
  definitions: NodeDefinitionMap,
): FieldValue {
  for (const { node, name } of path) {
    const subgraph = subgraphs.get(node.type);
    if (subgraph) {
      const outer = outerValueOf(node, subgraph, entrySlotOf(subgraph, name), definitions);
      if (outer?.kind === 'unresolved') return { value: undefined, heldBy: 'unknown' };
      if (outer !== null) return { value: outer.value, heldBy: 'instance' };
      continue;
    }
    const definition = definitions.get(node.type);
    if (!definition) break;
    const values = resolveWidgetValues(node, definition);
    return { value: values.ok ? values.byWidget.get(name) : undefined, heldBy: 'node' };
  }
  return { value: undefined, heldBy: 'unknown' };
}

export function entrySlotOf(subgraph: SubgraphDefinition, name: string): number {
  return (subgraph.inputs ?? []).findIndex((io) => io.name === name);
}

function innerFieldOf(
  { node, name }: PathField,
  subgraph: SubgraphDefinition,
): { readonly nodeId: NodeId; readonly name: string } | undefined {
  const entry = entryWidgetsOf(subgraph)[entrySlotOf(subgraph, name)];
  if (entry) return entry;
  const proxy = proxyWidgets(node).find((candidate) => candidate.widget === name);
  return proxy && { nodeId: proxy.nodeId, name: proxy.widget };
}
