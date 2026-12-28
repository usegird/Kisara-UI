import { displayGraph, type DisplayGraph } from '@/graph/subgraph-display';
import type { Workflow } from '@/graph/types';

export function useDisplayGraph(workflow: Workflow | null): DisplayGraph | null {
  return workflow ? displayGraph(workflow) : null;
}
