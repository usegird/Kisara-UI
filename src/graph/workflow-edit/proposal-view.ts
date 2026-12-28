import { appInputOrder } from '@/graph/app-input-order';
import { appInputEntries, isSameEntry, writeAppInputs } from '@/graph/app-inputs';
import { insertNodesAfter, orderedNodeIds } from '@/graph/order';
import { levelOfId, openSubgraphIds, withOpenSubgraphs } from '@/graph/subgraph-level';
import {
  nodeInputs,
  nodeOutputs,
  type NodeId,
  type Workflow,
  type WorkflowNode,
} from '@/graph/types';
import type { ProposalDiff } from '@/graph/workflow-edit/proposal-diff';

export function proposalView(base: Workflow, next: Workflow, diff: ProposalDiff): Workflow {
  const merged = withRemovedNodes(base, next);
  const changedInside = [...diff.nodes.keys()].flatMap((id) => levelOfId(id) ?? []);
  const open = new Set([...openSubgraphIds(base), ...changedInside]);
  return withRemovedAppInputs(base, withOpenSubgraphs(merged, [...open]));
}

function withRemovedNodes(base: Workflow, next: Workflow): Workflow {
  const kept = new Set(next.nodes.map((node) => node.id));
  if (base.nodes.every((node) => kept.has(node.id))) return next;
  const byId = new Map(base.nodes.map((node) => [node.id, node]));
  let merged = next;
  let previousId: NodeId | null = null;
  for (const id of orderedNodeIds(base)) {
    const node = byId.get(id);
    if (node !== undefined && !kept.has(id)) {
      const nodes = [...merged.nodes, withoutLinks(node)];
      merged = insertNodesAfter({ ...merged, nodes }, [id], { previousId });
    }
    previousId = id;
  }
  return merged;
}

function withoutLinks(node: WorkflowNode): WorkflowNode {
  return {
    ...node,
    inputs: nodeInputs(node).map((input) => ({ ...input, link: null })),
    outputs: nodeOutputs(node).map((output) => ({ ...output, links: null })),
  };
}

function withRemovedAppInputs(base: Workflow, next: Workflow): Workflow {
  const order = appInputOrder(base);
  const entries = appInputEntries(next);
  const known = entries.length;
  const indexOf = (at: number): number => {
    const ref = order[at];
    if (ref === undefined) return -1;
    return entries.findIndex((entry) => isSameEntry(entry, ref.nodeId, ref.widgetName));
  };
  for (let at = order.length - 1; at >= 0; at -= 1) {
    const ref = order[at];
    if (ref === undefined || indexOf(at) >= 0) continue;
    const old = appInputEntries(base).find((entry) =>
      isSameEntry(entry, ref.nodeId, ref.widgetName),
    );
    if (old === undefined) continue;
    const over = indexOf(at + 1);
    entries.splice(over < 0 ? entries.length : over, 0, old);
  }
  return entries.length === known ? next : writeAppInputs(next, entries);
}
