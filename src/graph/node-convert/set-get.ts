import { linkIndex } from '@/graph/link-read';
import { addLink, removeNode } from '@/graph/links';
import type { ConversionPlan, NodeConverter } from '@/graph/node-convert/convert-types';
import { nodeInputs, type ResolvedLink, type Workflow, type WorkflowNode } from '@/graph/types';
import { widgetValueList } from '@/graph/widgets';

const SET_TYPE = 'SetNode';
const GET_TYPE = 'GetNode';

export const setGetConverter: NodeConverter = {
  sources: [SET_TYPE, GET_TYPE],
  plan: (workflow, node) => {
    const name = pairNameOf(node);
    if (name === null) return null;
    const sets = workflow.nodes.filter(
      (item) => item.type === SET_TYPE && pairNameOf(item) === name,
    );
    const [set] = sets;
    if (set === undefined || sets.length !== 1) return null;
    const upstream = upstreamOf(workflow, set);
    if (upstream === null) return null;
    const gets = workflow.nodes.filter(
      (item) => item.type === GET_TYPE && pairNameOf(item) === name,
    );
    return planOf(upstream, [set, ...gets]);
  },
};

function planOf(upstream: ResolvedLink, pair: readonly WorkflowNode[]): ConversionPlan {
  const ids = new Set(pair.map((item) => item.id));
  return {
    targets: [],
    nodeIds: [...ids],
    apply: (workflow) => {
      const outgoing = [...linkIndex(workflow.links).values()].filter((link) =>
        ids.has(link.originId),
      );
      const removed = [...ids].reduce(removeNode, workflow);
      return outgoing.reduce(
        (current: Workflow, link) =>
          addLink(current, {
            originId: upstream.originId,
            originSlot: upstream.originSlot,
            targetId: link.targetId,
            targetSlot: link.targetSlot,
          }),
        removed,
      );
    },
  };
}

function upstreamOf(workflow: Workflow, set: WorkflowNode): ResolvedLink | null {
  const link = nodeInputs(set)[0]?.link;
  if (typeof link !== 'number') return null;
  return linkIndex(workflow.links).get(link) ?? null;
}

function pairNameOf(node: WorkflowNode): string | null {
  const name = widgetValueList(node)[0];
  return typeof name === 'string' && name.length > 0 ? name : null;
}
