import { subgraphDefinitions } from '@/graph/normalize';
import type { Workflow, WorkflowNode } from '@/graph/types';
import { isRecord } from '@/lib/guards';

export function withNamedCopies(workflow: Workflow): Workflow {
  const nodes = syncedNodes(workflow.nodes);
  let subgraphsChanged = false;
  const subgraphs = subgraphDefinitions(workflow).map((sub) => {
    const inner = syncedNodes(sub.nodes);
    if (inner === null) return sub;
    subgraphsChanged = true;
    return { ...sub, nodes: inner };
  });
  if (nodes === null && !subgraphsChanged) return workflow;
  return {
    ...workflow,
    ...(nodes === null ? {} : { nodes }),
    ...(subgraphsChanged ? { definitions: { ...workflow.definitions, subgraphs } } : {}),
  };
}

function syncedNodes(nodes: readonly WorkflowNode[]): WorkflowNode[] | null {
  let changed = false;
  const next = nodes.map((node) => {
    const named = node.widgets_values_named;
    const values = node.widgets_values;
    if (!isRecord(named) || !Array.isArray(values)) return node;
    const names = Object.keys(named);
    if (names.length !== values.length) return node;
    if (names.every((name, at) => Object.is(named[name], values[at]))) return node;
    changed = true;
    const synced = Object.fromEntries(
      names.map((name, at): [string, unknown] => [name, values[at]]),
    );
    return { ...node, widgets_values_named: synced };
  });
  return changed ? next : null;
}
