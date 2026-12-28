import type { NodeTiming, StepClock } from '@/queue/execution-state';

export interface StepReport {
  readonly nodeId: string | null;
  readonly value: number;
}

export function progressNodeOf(
  reported: Readonly<Record<string, unknown>>,
  runningNode: string | null,
  node: string | null,
): string | null {
  if (node === null) return runningNode;
  const expanded = Object.keys(reported).length > 0 && !Object.hasOwn(reported, node);
  return expanded ? (runningNode ?? node) : node;
}

export function withSteps(
  timingsById: Readonly<Record<string, readonly NodeTiming[]>>,
  promptId: string | null,
  step: StepReport,
  now: number,
): Readonly<Record<string, readonly NodeTiming[]>> {
  const timings = promptId === null ? undefined : timingsById[promptId];
  if (promptId === null || !timings) return timingsById;

  const index = timings.findLastIndex(
    (timing) => timing.nodeId === step.nodeId && timing.endedAt === null,
  );
  const open = timings[index];
  if (!open) return timingsById;

  const steps = tickSteps(open.steps, step.value, now);
  if (!steps || steps === open.steps) return timingsById;

  return { ...timingsById, [promptId]: timings.with(index, { ...open, steps }) };
}

function tickSteps(
  clock: StepClock | undefined,
  value: number,
  now: number,
): StepClock | undefined {
  if (value <= 0) return clock;
  if (!clock) return { value, at: now, count: 0, spanMs: 0 };
  if (value === clock.value) return clock;
  if (value < clock.value) return { ...clock, value, at: now };

  return {
    value,
    at: now,
    count: clock.count + value - clock.value,
    spanMs: clock.spanMs + now - clock.at,
  };
}
