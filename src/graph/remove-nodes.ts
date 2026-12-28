import { appInputNames, removeAppInputs } from '@/graph/app-inputs';
import { removeNode, removeNodeKeepingLinks } from '@/graph/links';
import { removeFromX } from '@/graph/order';
import { setSubgraphOpen } from '@/graph/subgraph-level';
import type { NodeId, Workflow } from '@/graph/types';

export interface RemoveOptions {
  readonly outer: boolean;
  readonly keepLinks?: boolean | undefined;
}

export function removeNodesFromLevel(
  target: Workflow,
  nodeIds: readonly NodeId[],
  { outer, keepLinks = true }: RemoveOptions,
): Workflow {
  let current = target;
  for (const nodeId of nodeIds) {
    const refs = [...appInputNames(current, nodeId)].map((widgetName) => ({ nodeId, widgetName }));
    const cleared = outer ? setSubgraphOpen(current, nodeId, false) : current;
    const shifted = removeFromX(removeAppInputs(cleared, refs), nodeId);
    current = keepLinks ? removeNodeKeepingLinks(shifted, nodeId) : removeNode(shifted, nodeId);
  }
  return current;
}
