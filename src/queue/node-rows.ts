import type { PromptNode } from '@/port/run';
import {
  linkedNodeId,
  type NodeDuration,
  type StepTotals,
  type TaskSettings,
} from '@/queue/task-detail';

function addSteps(a: StepTotals | undefined, b: StepTotals | undefined): StepTotals | undefined {
  if (!a || !b) return a ?? b;
  return { count: a.count + b.count, spanMs: a.spanMs + b.spanMs };
}

export interface TaskNodeRow {
  readonly nodeId: string;
  readonly classType: string | null;
  readonly order: number | null;
  readonly durationMs: number | null;
  readonly steps?: StepTotals;
  readonly skipped: boolean;
  readonly values: readonly { readonly name: string; readonly text: string }[];
}

export interface RowSource {
  readonly nodes: ReadonlyMap<string, PromptNode>;
  readonly skipped: readonly string[];
}

export function mergeNodeRows(
  settings: readonly TaskSettings[],
  durations: readonly NodeDuration[],
  { nodes, skipped }: RowSource,
): TaskNodeRow[] {
  const byNode = new Map(settings.map((node) => [node.nodeId, node]));
  const ran = new Map<string, TaskNodeRow>();

  for (const duration of durations) {
    const { nodeId } = duration;
    const previous = ran.get(nodeId);
    if (previous) {
      ran.set(nodeId, addRun(previous, duration));
      continue;
    }

    const node = byNode.get(nodeId);
    ran.set(nodeId, {
      nodeId,
      classType: nodes.get(nodeId)?.classType ?? null,
      order: null,
      durationMs: duration.durationMs,
      ...(duration.steps ? { steps: duration.steps } : {}),
      skipped: false,
      values: node?.values ?? [],
    });
  }

  const skippedIds = new Set(skipped);
  const rest = new Map(
    settings
      .filter((node) => !ran.has(node.nodeId))
      .map((node): [string, TaskNodeRow] => [
        node.nodeId,
        { ...node, order: null, durationMs: null, skipped: skippedIds.has(node.nodeId) },
      ]),
  );
  let order = 0;
  return placeByLinks([...ran.values()], rest, nodes).map((row) =>
    row.skipped || ran.has(row.nodeId) ? { ...row, order: ++order } : row,
  );
}

function placeByLinks(
  ran: readonly TaskNodeRow[],
  rest: ReadonlyMap<string, TaskNodeRow>,
  nodes: ReadonlyMap<string, PromptNode>,
): TaskNodeRow[] {
  const rows: TaskNodeRow[] = [];
  const visited = new Set(ran.map((row) => row.nodeId));

  const placeUpstream = (nodeId: string): void => {
    for (const value of Object.values(nodes.get(nodeId)?.inputs ?? {})) {
      const from = linkedNodeId(value);
      if (from !== null) place(from);
    }
  };
  const place = (nodeId: string): void => {
    if (visited.has(nodeId)) return;
    visited.add(nodeId);
    placeUpstream(nodeId);
    const row = rest.get(nodeId);
    if (row) rows.push(row);
  };

  for (const row of ran) {
    placeUpstream(row.nodeId);
    rows.push(row);
  }
  for (const nodeId of rest.keys()) place(nodeId);
  return rows;
}

function addRun(row: TaskNodeRow, duration: NodeDuration): TaskNodeRow {
  const steps = addSteps(row.steps, duration.steps);
  const durationMs =
    duration.durationMs === null ? row.durationMs : (row.durationMs ?? 0) + duration.durationMs;

  return { ...row, durationMs, ...(steps ? { steps } : {}) };
}
