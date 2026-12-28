import { inLevel } from '@/graph/level-edit';
import { linkIndex } from '@/graph/link-read';
import { unpinMoved } from '@/graph/node-flags';
import { insertNodesAfter, orderedNodeIds, removeFromX, topologicalOrder } from '@/graph/order';
import { levelOfId } from '@/graph/subgraph-level';
import type { NodeId, Workflow } from '@/graph/types';
import type { EditDraft, FloatingNodes } from '@/graph/workflow-edit/edit-types';
import { steadyItems } from '@/lib/steady-items';

export function placeFloating(draft: EditDraft): EditDraft {
  const levels = new Map<NodeId | null, Map<NodeId, NodeId | null>>();
  for (const [id, after] of draft.floating) {
    const level = levelOfId(id);
    const known = levels.get(level) ?? new Map<NodeId, NodeId | null>();
    levels.set(level, known.set(id, after));
  }
  let { workflow } = draft;
  for (const [level, floating] of levels) {
    workflow = inLevel(workflow, level, (current) => placeInLevel(current, floating));
  }
  return workflow === draft.workflow
    ? draft
    : { ...draft, workflow: unpinMoved(draft.workflow, workflow) };
}

function placeInLevel(level: Workflow, floating: FloatingNodes): Workflow {
  const current = orderedNodeIds(level);
  const wanted = wantedOrder(level, current, floating);
  if (wanted.every((id, index) => id === current[index])) return level;

  const steady = steadyItems(current, wanted);
  const keepsOthers = current.every((id) => floating.has(id) || steady.has(id));
  const lifted = new Set(
    current.filter((id) => floating.has(id) && !(keepsOthers && steady.has(id))),
  );
  let next = level;
  for (const id of lifted) {
    const closed = removeFromX(next, id);
    next = { ...closed, nodes: closed.nodes.filter((node) => node.id !== id) };
  }
  const byId = new Map(level.nodes.map((node) => [node.id, node]));
  let previousId: NodeId | null = null;
  let run: NodeId[] = [];
  const insertRun = (): void => {
    if (run.length === 0) return;
    const nodes = [...next.nodes, ...run.flatMap((id) => byId.get(id) ?? [])];
    next = insertNodesAfter({ ...next, nodes }, run, { previousId });
    run = [];
  };
  for (const id of wanted) {
    if (lifted.has(id)) {
      run.push(id);
      continue;
    }
    insertRun();
    previousId = id;
  }
  insertRun();
  const placed = new Map(next.nodes.map((node) => [node.id, node]));
  return { ...next, nodes: level.nodes.flatMap((node) => placed.get(node.id) ?? []) };
}

interface Neighbours {
  readonly origins: ReadonlyMap<NodeId, ReadonlySet<NodeId>>;
  readonly targets: ReadonlyMap<NodeId, ReadonlySet<NodeId>>;
}

const NONE: ReadonlySet<NodeId> = new Set();

function wantedOrder(
  level: Workflow,
  current: readonly NodeId[],
  floating: FloatingNodes,
): readonly NodeId[] {
  const links = neighboursOf(level);
  const order = current.filter((id) => !floating.has(id));
  let waiting = topologicalOrder(level).filter((id) => floating.has(id));
  while (waiting.length > 0) {
    const chosen = nextToPlace(waiting, order, links, floating);
    if (chosen === undefined) return [...order, ...waiting];
    order.splice(spotIn(order, chosen, links, floating), 0, chosen);
    waiting = waiting.filter((id) => id !== chosen);
  }
  return order;
}

function nextToPlace(
  waiting: readonly NodeId[],
  order: readonly NodeId[],
  { origins, targets }: Neighbours,
  floating: FloatingNodes,
): NodeId | undefined {
  const placed = new Set(order);
  const left = new Set(waiting);
  const touches = (ids: ReadonlySet<NodeId> | undefined, among: ReadonlySet<NodeId>): boolean =>
    [...(ids ?? NONE)].some((id) => among.has(id));
  const settledBy = (side: Neighbours['origins']) => (id: NodeId) =>
    touches(side.get(id), placed) && !touches(side.get(id), left);
  const knownBy = (side: Neighbours['origins']) => (id: NodeId) => touches(side.get(id), placed);
  return (
    waiting.find(settledBy(targets)) ??
    waiting.find(settledBy(origins)) ??
    waiting.find(knownBy(targets)) ??
    waiting.find(knownBy(origins)) ??
    waiting.find((id) => placed.has(floating.get(id) ?? -1))
  );
}

function spotIn(
  order: readonly NodeId[],
  id: NodeId,
  { origins, targets }: Neighbours,
  floating: FloatingNodes,
): number {
  const placesOf = (ids: ReadonlySet<NodeId> | undefined): number[] =>
    [...(ids ?? NONE)].map((other) => order.indexOf(other)).filter((at) => at >= 0);
  const before = Math.min(order.length, ...placesOf(targets.get(id)));
  const after = Math.max(-1, ...placesOf(origins.get(id))) + 1;
  const asked = order.indexOf(floating.get(id) ?? -1) + 1;
  if (asked > 0 && asked >= after && asked <= before) return asked;
  if (placesOf(targets.get(id)).length > 0) return before;
  if (after === 0) return asked > 0 ? asked : order.length;
  let at = after;
  while (floating.has(order[at] ?? -1)) at += 1;
  return at;
}

function neighboursOf(level: Workflow): Neighbours {
  const origins = new Map<NodeId, Set<NodeId>>();
  const targets = new Map<NodeId, Set<NodeId>>();
  const add = (map: Map<NodeId, Set<NodeId>>, key: NodeId, id: NodeId): void => {
    map.set(key, (map.get(key) ?? new Set<NodeId>()).add(id));
  };
  for (const { originId, targetId } of linkIndex(level.links).values()) {
    add(origins, targetId, originId);
    add(targets, originId, targetId);
  }
  return { origins, targets };
}
