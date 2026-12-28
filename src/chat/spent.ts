import type { SpentRecord } from '@/chat/round-types';
import type { Candidate, ResponseRecord, ResponseTiming } from '@/chat/types';
import type { TokenUsage, ToolBilling } from '@/port/llm-port';

const REASONING_GAP = '\n\n';

export interface CandidateTotal extends ResponseRecord {
  readonly count: number;
}

export function continueCandidate(candidate: Candidate, content: string): Candidate {
  const { finishReason, ...rest } = candidate;
  void finishReason;
  const reasoning =
    rest.reasoning.trim().length === 0 ? '' : `${rest.reasoning.trimEnd()}${REASONING_GAP}`;
  return { ...carrySpent(rest), content, reasoning, end: { kind: 'streaming' } };
}

function carrySpent(candidate: Candidate): Candidate {
  const { usage, timing, billing, ...rest } = candidate;
  if (usage === undefined && billing === undefined) {
    return timing === undefined ? candidate : rest;
  }
  const { count, ...total } = totalOf(candidate);
  const lastPrompt = usage?.prompt ?? rest.spent?.lastPrompt;
  const spent: SpentRecord = {
    count,
    ...total,
    ...(lastPrompt === undefined ? {} : { lastPrompt }),
  };
  return { ...rest, spent };
}

export function totalOf(
  candidate: Candidate,
  timing: ResponseTiming | undefined = candidate.timing,
): CandidateTotal {
  const { usage, billing, spent } = candidate;
  if (spent === undefined) return { count: usage === undefined ? 0 : 1, usage, timing, billing };
  return {
    count: spent.count + (usage === undefined ? 0 : 1),
    usage: addUsage(spent.usage, usage),
    timing: usage === undefined ? spent.timing : addTiming(spent.timing, timing),
    billing: addBilling(spent.billing, billing),
  };
}

function addUsage(
  before: TokenUsage | undefined,
  after: TokenUsage | undefined,
): TokenUsage | undefined {
  if (before === undefined || after === undefined) return before ?? after;
  const cacheRead = addKnown(before.cacheRead, after.cacheRead);
  const cacheWrite = addKnown(before.cacheWrite, after.cacheWrite);
  return {
    prompt: before.prompt + after.prompt,
    completion: before.completion + after.completion,
    ...(cacheRead === undefined ? {} : { cacheRead }),
    ...(cacheWrite === undefined ? {} : { cacheWrite }),
  };
}

function addTiming(
  before: ResponseTiming | undefined,
  after: ResponseTiming | undefined,
): ResponseTiming | undefined {
  if (before === undefined || after === undefined) return before ?? after;
  return {
    firstMs: before.firstMs,
    receivingMs: addKnown(before.receivingMs, after.receivingMs),
    referenceUsd: addKnown(before.referenceUsd, after.referenceUsd),
  };
}

function addBilling(
  before: ToolBilling | undefined,
  after: ToolBilling | undefined,
): ToolBilling | undefined {
  if (before === undefined || after === undefined) return before ?? after;
  return {
    searches: addKnown(before.searches, after.searches),
    fetches: addKnown(before.fetches, after.fetches),
    toolCalls: addKnown(before.toolCalls, after.toolCalls),
    cost: addKnown(before.cost, after.cost),
    inferenceCost: addKnown(before.inferenceCost, after.inferenceCost),
  };
}

function addKnown(before: number | undefined, after: number | undefined): number | undefined {
  return before === undefined && after === undefined ? undefined : (before ?? 0) + (after ?? 0);
}
