import type { NodeDefinitionMap, NodeId, Workflow, WorkflowNode } from '@/graph/types';

export interface ConversionPlan {
  readonly targets: readonly string[];
  readonly nodeIds: readonly NodeId[];
  readonly apply: (workflow: Workflow) => Workflow;
}

export interface NodeConverter {
  readonly sources: readonly string[];
  readonly plan: (
    workflow: Workflow,
    node: WorkflowNode,
    definitions: NodeDefinitionMap,
  ) => ConversionPlan | null;
}
