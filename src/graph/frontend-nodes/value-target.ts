import { definitionOf } from '@/graph/frontend-nodes/frontend-nodes';
import type { FirstTarget } from '@/graph/frontend-nodes/value-definition';
import { entrySlotOf, fieldPathOf, type SubgraphMap } from '@/graph/subgraph-field-path';
import { outerValueOf } from '@/graph/subgraph-values';
import type { NodeDefinitionMap, WorkflowNode } from '@/graph/types';
import { resolveWidgetValues } from '@/graph/widgets';

interface TargetField {
  readonly node: WorkflowNode;
  readonly name: string;
}

export function targetFieldOf(target: FirstTarget, subgraphs: SubgraphMap): TargetField | null {
  const field = pathOf(target, subgraphs).at(-1);
  return field === undefined || subgraphs.has(field.node.type) ? null : field;
}

export function targetValueOf(
  target: FirstTarget,
  subgraphs: SubgraphMap,
  definitions: NodeDefinitionMap,
): unknown {
  for (const { node, name } of pathOf(target, subgraphs)) {
    const subgraph = subgraphs.get(node.type);
    if (subgraph) {
      const outer = outerValueOf(node, subgraph, entrySlotOf(subgraph, name), definitions);
      if (outer?.kind === 'value') return outer.value;
      continue;
    }
    const definition = definitionOf(definitions, node.type);
    const values = definition && resolveWidgetValues(node, definition);
    return values?.ok ? values.byInput.get(name) : undefined;
  }
  return undefined;
}

function pathOf({ node, input }: FirstTarget, subgraphs: SubgraphMap): readonly TargetField[] {
  const isInstance = subgraphs.has(node.type);
  const name = isInstance ? input.name : (input.widget?.name ?? input.name);
  return fieldPathOf({ node, name, subgraphId: null }, subgraphs);
}
