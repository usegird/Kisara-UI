import { alignSlots } from '@/graph/align-slots';
import {
  APP_INPUT_SPANS,
  appInputEntries,
  appInputSpanKey,
  appInputSpans,
  dropLinkedAppInputs,
  setAppInputSpan,
  writeAppInputs,
} from '@/graph/app-inputs';
import { linkIndex, readLink } from '@/graph/link-read';
import { removeNode } from '@/graph/links';
import { subgraphDefinitions } from '@/graph/normalize';
import { insertAfterX, orderedNodeIds, removeFromX } from '@/graph/order';
import { editLevel, instanceDefinition, levelOfId, subgraphLevel } from '@/graph/subgraph-level';
import {
  nodeInputs,
  nodeOutputs,
  type NodeDefinitionMap,
  type NodeId,
  type Workflow,
  type WorkflowLink,
  type WorkflowNode,
} from '@/graph/types';
import type { AppInputValues } from '@/graph/workflow-edit/edit-types';
import type { ProposalSide } from '@/graph/workflow-edit/proposal-diff';
import { lastLinkIdOf, lastNodeIdOf } from '@/graph/workflow-ids';
import { steadyItems } from '@/lib/steady-items';

export function acceptedNodesOf(
  base: Workflow,
  next: Workflow,
  nodeId: NodeId,
): ReadonlySet<NodeId> {
  const level = levelOfId(nodeId);
  const before = level === null ? base : subgraphLevel(base, level);
  const after = level === null ? next : subgraphLevel(next, level);
  const accepted = new Set([nodeId]);
  if (before === null || after === null) return accepted;
  const known = new Set(before.nodes.map((node) => node.id));
  const present = new Set(after.nodes.map((node) => node.id));
  const links = [...linkIndex(after.links).values()];
  for (const id of accepted) {
    for (const { originId, targetId } of links) {
      if (targetId === id && present.has(originId) && !known.has(originId)) accepted.add(originId);
    }
  }
  return accepted;
}

export function withAcceptedNodes(
  base: ProposalSide,
  next: ProposalSide,
  ids: ReadonlySet<NodeId>,
  definitions: NodeDefinitionMap,
): ProposalSide {
  const [first] = ids;
  if (first === undefined) return base;
  const level = levelOfId(first);
  if (level !== null) {
    const after = subgraphLevel(next.workflow, level);
    if (after === null) return base;
    const inner = editLevel(base.workflow, level, (before) => mergeLevel(before, after, ids));
    return { ...base, workflow: alignSlots(base.workflow, inner, definitions) };
  }
  const nodes = mergeLevel(base.workflow, next.workflow, ids);
  const inside = withInnerDefinitions(nodes, next.workflow, ids);
  const inputs = dropLinkedAppInputs(withAppInputsOf(inside, next.workflow, ids));
  return {
    workflow: alignSlots(base.workflow, inputs, definitions),
    values: withValuesOf(base.values, next.values, ids),
  };
}

function mergeLevel(base: Workflow, next: Workflow, ids: ReadonlySet<NodeId>): Workflow {
  const after = new Map(next.nodes.map((node) => [node.id, node]));
  let level = base;
  for (const id of ids) {
    if (!after.has(id)) level = removeNode(removeFromX(level, id), id);
  }
  const kept = new Set([...ids].filter((id) => after.has(id)));
  const nextOrder = orderedNodeIds(next);
  const before = new Set(level.nodes.map((node) => node.id));
  const steady = steadyItems(
    orderedNodeIds(level).filter((id) => after.has(id)),
    nextOrder.filter((id) => before.has(id)),
  );
  for (const id of nextOrder) {
    const node = kept.has(id) ? after.get(id) : undefined;
    if (node === undefined) continue;
    const known = steady.has(id) ? 'keep' : 'move';
    level = withNodeOf(level, node, before.has(id) ? known : 'add', nextOrder);
  }
  return withLinksOf(level, next, kept);
}

function withNodeOf(
  level: Workflow,
  node: WorkflowNode,
  place: 'keep' | 'move' | 'add',
  nextOrder: readonly NodeId[],
): Workflow {
  if (place === 'add') {
    const added: Workflow = {
      ...level,
      nodes: [...level.nodes, node],
      last_node_id: Math.max(lastNodeIdOf(level), node.id),
    };
    return insertAfterX(added, node.id, previousIn(level, node.id, nextOrder));
  }
  const written: Workflow = {
    ...level,
    nodes: level.nodes.map((old) => (old.id === node.id ? { ...node, pos: old.pos } : old)),
  };
  if (place === 'keep') return written;
  const previous = previousIn(level, node.id, nextOrder);
  return insertAfterX(removeFromX(written, node.id), node.id, previous);
}

function previousIn(level: Workflow, id: NodeId, nextOrder: readonly NodeId[]): NodeId | null {
  const present = new Set(level.nodes.map((node) => node.id));
  const before = nextOrder.slice(0, nextOrder.indexOf(id));
  const previous = before.reverse().find((candidate) => present.has(candidate)) ?? null;
  const inNext = new Set(nextOrder);
  const order = orderedNodeIds(level);
  const start = previous === null ? 0 : order.indexOf(previous) + 1;
  const end = order.findIndex((candidate, at) => at >= start && inNext.has(candidate));
  return order.slice(start, end < 0 ? order.length : end).at(-1) ?? previous;
}

function withLinksOf(level: Workflow, next: Workflow, kept: ReadonlySet<NodeId>): Workflow {
  const present = new Set(level.nodes.map((node) => node.id));
  const nextLinks = new Map(next.links.map((link) => [readLink(link)?.id, link]));
  const touched = new Set(kept);
  const links = level.links.filter((link) => {
    const read = readLink(link);
    if (read === null || !kept.has(read.targetId)) return true;
    touched.add(read.originId);
    return false;
  });
  const received = next.links.filter((link) => {
    const read = readLink(link);
    if (read === null || !kept.has(read.targetId)) return false;
    if (read.originId >= 0 && !present.has(read.originId)) return false;
    touched.add(read.originId);
    return true;
  });
  const others = links.map((link) => {
    const read = readLink(link);
    if (read === null || !kept.has(read.originId)) return link;
    const other = nextLinks.get(read.id);
    const slot = other === undefined ? undefined : readLink(other)?.originSlot;
    return slot === undefined ? link : withOriginSlot(link, slot);
  });
  const merged = [...others, ...received];
  const last = Math.max(lastLinkIdOf(level), ...merged.map((link) => readLink(link)?.id ?? 0));
  return {
    ...level,
    links: merged,
    ...(received.length > 0 ? { last_link_id: last } : {}),
    nodes: level.nodes.map((node) => (touched.has(node.id) ? withSlotLinks(node, merged) : node)),
  };
}

function withOriginSlot(link: WorkflowLink, slot: number): WorkflowLink {
  if (!Array.isArray(link)) return { ...link, origin_slot: slot };
  const [id, originId, , targetId, targetSlot, type] = link;
  return [id, originId, slot, targetId, targetSlot, type];
}

function withSlotLinks(node: WorkflowNode, links: readonly WorkflowLink[]): WorkflowNode {
  const read = links.flatMap((link) => readLink(link) ?? []);
  const incoming = read.filter((link) => link.targetId === node.id);
  const outgoing = read.filter((link) => link.originId === node.id);
  return {
    ...node,
    ...(Array.isArray(node.inputs)
      ? {
          inputs: nodeInputs(node).map((input, slot) => ({
            ...input,
            link: incoming.find((link) => link.targetSlot === slot)?.id ?? null,
          })),
        }
      : {}),
    ...(Array.isArray(node.outputs)
      ? {
          outputs: nodeOutputs(node).map((output, slot) => {
            const ids = outgoing.filter((link) => link.originSlot === slot).map((link) => link.id);
            return ids.length === 0 && !output.links ? output : { ...output, links: ids };
          }),
        }
      : {}),
  };
}

function withInnerDefinitions(
  workflow: Workflow,
  next: Workflow,
  ids: ReadonlySet<NodeId>,
): Workflow {
  const accepted = new Map(
    [...ids].flatMap((id) => {
      const definition = instanceDefinition(next, id);
      return definition === null ? [] : [[definition.id, definition] as const];
    }),
  );
  if (accepted.size === 0) return workflow;
  const subgraphs = subgraphDefinitions(workflow).map((old) => accepted.get(old.id) ?? old);
  return { ...workflow, definitions: { ...workflow.definitions, subgraphs } };
}

function withAppInputsOf(workflow: Workflow, next: Workflow, ids: ReadonlySet<NodeId>): Workflow {
  const keyOf = (entry: readonly unknown[]): string =>
    appInputSpanKey(Number(entry[0]), String(entry[1]));
  const isAccepted = (entry: readonly unknown[]): boolean => ids.has(Number(entry[0]));
  const before = appInputEntries(workflow);
  const after = appInputEntries(next);
  const mine = [...before, ...after].filter(isAccepted);
  if (mine.length === 0) return workflow;
  const entries = before.filter((entry) => !isAccepted(entry));
  after.forEach((entry, at) => {
    if (!isAccepted(entry)) return;
    const present = new Map(entries.map((known, index) => [keyOf(known), index]));
    const previous = after
      .slice(0, at)
      .reverse()
      .find((other) => present.has(keyOf(other)));
    const place = previous === undefined ? 0 : (present.get(keyOf(previous)) ?? -1) + 1;
    entries.splice(place, 0, entry);
  });
  const spans = appInputSpans(next);
  return mine.reduce(
    (current, entry) =>
      setAppInputSpan(
        current,
        Number(entry[0]),
        String(entry[1]),
        spans.get(keyOf(entry)) ?? APP_INPUT_SPANS,
      ),
    writeAppInputs(workflow, entries),
  );
}

function withValuesOf(
  base: AppInputValues,
  next: AppInputValues,
  ids: ReadonlySet<NodeId>,
): AppInputValues {
  const isAccepted = ([promptId]: readonly [string, unknown]): boolean =>
    ids.has(Number(promptId.split(':')[0]));
  return new Map([
    ...[...base].filter((entry) => !isAccepted(entry)),
    ...[...next].filter(isAccepted),
  ]);
}
