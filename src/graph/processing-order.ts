import {
  groupMembership,
  groupParents,
  itemAt,
  levelItemKey,
  type LevelItem,
  type Membership,
} from '@/graph/groups';
import { lanes, laneSuccessors } from '@/graph/lane';
import { latestOrder, type Edge } from '@/graph/latest-order';
import { orderedNodeIds } from '@/graph/layout-read';
import { linkIndex } from '@/graph/link-read';
import type { NodeId, ResolvedLink, Workflow } from '@/graph/types';
import { isRecord } from '@/lib/guards';

function deadInputOf(workflow: Workflow, links: readonly ResolvedLink[]) {
  const byId = new Map(workflow.nodes.map((node) => [node.id, node]));
  const used = new Set(links.map((link) => `${String(link.originId)}:${String(link.originSlot)}`));
  return (link: ResolvedLink): boolean => {
    const outputs: unknown = byId.get(link.targetId)?.outputs;
    if (!Array.isArray(outputs)) return false;
    const slots = outputs.flatMap((output: unknown, slot) =>
      isRecord(output) && 'type' in output && output.type === link.type ? [slot] : [],
    );
    return (
      slots.length > 0 &&
      slots.every((slot) => !used.has(`${String(link.targetId)}:${String(slot)}`))
    );
  };
}

export function topologicalOrder(workflow: Workflow): NodeId[] {
  const current = orderedNodeIds(workflow);
  const membership = groupMembership(workflow);
  const parents = groupParents(workflow);
  const all = [...linkIndex(workflow.links).values()];
  const dead = deadInputOf(workflow, all);

  const level = (
    ids: readonly NodeId[],
    container: number | null,
    rankOf: (id: NodeId) => number,
  ): NodeId[] => {
    const unitOf = (id: NodeId): LevelItem =>
      itemAt(id, container, membership, parents) ?? { kind: 'node', id };
    const members = new Map<string, { readonly unit: LevelItem; readonly ids: NodeId[] }>();
    for (const id of ids) {
      const unit = unitOf(id);
      const known = members.get(levelItemKey(unit));
      if (known) known.ids.push(id);
      else members.set(levelItemKey(unit), { unit, ids: [id] });
    }
    const inside = new Set(ids);
    const edges = all
      .filter(
        ({ originId, targetId }) =>
          container === null || (inside.has(originId) && inside.has(targetId)),
      )
      .map((link) => ({
        from: levelItemKey(unitOf(link.originId)),
        to: levelItemKey(unitOf(link.targetId)),
        slot: link.targetSlot,
        use: !dead(link),
      }));
    const leaving = all.filter(
      (link) => inside.has(link.originId) && !inside.has(link.targetId) && !dead(link),
    );
    const exits = exitEdges(leaving, edges, (id) => levelItemKey(unitOf(id)), rankOf);
    const order = latestOrder(
      [...new Set([...members.keys(), ...exits.map((edge) => edge.to)])],
      [...edges, ...exits],
      (key) => members.get(key)?.unit.kind === 'group',
    ).filter((key) => members.has(key));
    const position = new Map(order.map((key, at) => [key, at]));
    const innerRank = (id: NodeId): number =>
      inside.has(id) ? (position.get(levelItemKey(unitOf(id))) ?? 0) : order.length + rankOf(id);
    return order.flatMap((key) => {
      const entry = members.get(key);
      if (!entry) return [];
      return entry.unit.kind === 'group'
        ? level(entry.ids, entry.unit.index, innerRank)
        : entry.ids;
    });
  };
  return lanesBeforeTarget(
    level(current, null, () => 0),
    workflow,
    membership,
  );
}

function exitEdges(
  leaving: readonly ResolvedLink[],
  edges: readonly Edge<string>[],
  keyOf: (id: NodeId) => string,
  rankOf: (id: NodeId) => number,
): Edge<string>[] {
  const usedInside = new Set(edges.filter((edge) => edge.from !== edge.to).map((e) => e.from));
  const first = new Map<string, ResolvedLink>();
  for (const link of leaving) {
    const from = keyOf(link.originId);
    const known = first.get(from);
    if (usedInside.has(from) || (known && rankOf(known.targetId) <= rankOf(link.targetId)))
      continue;
    first.set(from, link);
  }
  return [...first].map(([from, link]) => ({
    from,
    to: `exit:${String(link.targetId)}`,
    slot: link.targetSlot,
    use: true,
  }));
}

function lanesBeforeTarget(
  order: readonly NodeId[],
  workflow: Workflow,
  membership: Membership,
): NodeId[] {
  let result = [...order];
  for (const { ids, target } of lanes(
    laneSuccessors(new Set(order), workflow.links, membership),
    workflow.links,
  )) {
    const rest = result.filter((id) => !ids.includes(id));
    const at = rest.indexOf(target);
    if (at >= 0) result = [...rest.slice(0, at), ...ids, ...rest.slice(at)];
  }
  return result;
}
