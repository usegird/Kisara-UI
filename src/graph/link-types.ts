import type { LevelIndex } from '@/graph/frontend-nodes/value-definition';
import { canFeed, valueOutputType } from '@/graph/frontend-nodes/value-link';
import { linkIndex } from '@/graph/link-read';
import { typesMatch } from '@/graph/slot-types';
import { sharedLevel, subgraphLevel } from '@/graph/subgraph-level';
import {
  nodeInputs,
  nodeOutputs,
  slotTypeName,
  type NodeId,
  type Workflow,
  type WorkflowNode,
} from '@/graph/types';

export interface LinkTarget {
  readonly nodeId: NodeId;
  readonly slot: number;
  readonly widgetType?: string | undefined;
}

export function canConnect(
  workflow: Workflow,
  origin: { readonly nodeId: NodeId; readonly slot: number },
  target: LinkTarget,
): boolean {
  const levelId = sharedLevel([origin.nodeId, target.nodeId]);
  if (levelId === undefined) return false;
  const level = levelId === null ? workflow : subgraphLevel(workflow, levelId);
  const node = level?.nodes.find((candidate) => candidate.id === origin.nodeId);
  if (!level || !node) return false;

  const receiver = level.nodes.find((candidate) => candidate.id === target.nodeId);
  const input = nodeInputs(receiver)[target.slot];
  const inputType = target.widgetType ?? slotTypeName(input?.type);
  const isField = target.widgetType !== undefined || input?.widget !== undefined;
  if (!canFeed(node, inputType, isField)) return false;
  const index = { nodes: level.nodes, links: linkIndex(level.links) };
  return typesMatch(outputTypeOf(index, node, origin.slot), inputType);
}

export function outputTypeOf(level: LevelIndex, node: WorkflowNode, slot: number): string {
  return valueOutputType(level, node) ?? slotTypeName(nodeOutputs(node)[slot]?.type);
}
