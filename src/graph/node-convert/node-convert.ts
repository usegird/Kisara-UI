import type { ConversionPlan, NodeConverter } from '@/graph/node-convert/convert-types';
import { powerLoraConverter } from '@/graph/node-convert/power-lora';
import { seedConverter } from '@/graph/node-convert/rgthree-seed';
import { setGetConverter } from '@/graph/node-convert/set-get';
import { levelOfId, subgraphLevel } from '@/graph/subgraph-level';
import type { NodeDefinitionMap, NodeId, Workflow } from '@/graph/types';

const CONVERTERS: readonly NodeConverter[] = [setGetConverter, seedConverter, powerLoraConverter];

export interface NodeConversion {
  readonly targets: readonly string[];
  readonly nodeIds: readonly NodeId[];
}

export function conversionOf(
  workflow: Workflow,
  nodeId: NodeId,
  definitions: NodeDefinitionMap,
): NodeConversion | null {
  const level = levelOfId(nodeId);
  const target = level === null ? workflow : subgraphLevel(workflow, level);
  if (target === null) return null;
  const plan = planOf(target, nodeId, definitions);
  return plan === null ? null : { targets: plan.targets, nodeIds: plan.nodeIds };
}

export function convertNodeIn(
  level: Workflow,
  nodeId: NodeId,
  definitions: NodeDefinitionMap,
): Workflow {
  return planOf(level, nodeId, definitions)?.apply(level) ?? level;
}

export function isConvertibleIn(
  level: Workflow,
  nodeId: NodeId,
  definitions: NodeDefinitionMap,
): boolean {
  return planOf(level, nodeId, definitions) !== null;
}

function planOf(
  workflow: Workflow,
  nodeId: NodeId,
  definitions: NodeDefinitionMap,
): ConversionPlan | null {
  const node = workflow.nodes.find((item) => item.id === nodeId);
  if (node === undefined) return null;
  const converter = CONVERTERS.find((item) => item.sources.includes(node.type));
  return converter?.plan(workflow, node, definitions) ?? null;
}
