import { assembleParts, mergeParts } from '@/chat/assemble';
import { isStreaming, selectedCandidate } from '@/chat/edit';
import { droppableCount, historyStartOf, purgedCount, summarizedCount } from '@/chat/history-start';
import { NO_SOURCES, type PromptSources } from '@/chat/macros';
import { createTokenCounter } from '@/chat/token-weights';
import type { Candidate, Chat, PromptComposition } from '@/chat/types';
import type { ChatContentPart, ChatRequestMessage } from '@/port/llm-port';

const LOW_SURROGATE = 0xdc00;
const SURROGATE_END = 0xe000;

export const IMAGE_TOKENS = 256;

const MESSAGE_OVERHEAD = 4;
const MIN_RATIO = 0.5;
const MAX_RATIO = 3;

const REPLY_RESERVE_SHARE = 4;
const MAX_REPLY_RESERVE = 4096;
export const NEAR_LIMIT_SHARE = 0.8;

export function inputLimitOf(context: number | null, maxTokens: number | undefined): number | null {
  if (context === null) return null;
  return Math.max(0, context - replyReserveOf(context, maxTokens));
}

export function replyReserveOf(context: number, maxTokens: number | undefined): number {
  if (maxTokens !== undefined) return maxTokens;
  return Math.min(MAX_REPLY_RESERVE, Math.floor(context / REPLY_RESERVE_SHARE));
}

export function isNearInputLimit(candidate: Candidate | undefined, limit: number | null): boolean {
  if (candidate === undefined || limit === null || limit === 0) return false;
  const { usage, sentEstimate } = candidate;
  const used = usage === undefined ? sentEstimate : usage.prompt + usage.completion;
  return used !== undefined && used >= limit * NEAR_LIMIT_SHARE;
}

export function estimateText(text: string): number {
  const count = createTokenCounter();
  let total = 0;
  for (let index = 0; index < text.length; index += 1) total += count(text.charCodeAt(index));
  return total;
}

export function fittingEnd(text: string, from: number, tokens: number): number {
  const count = createTokenCounter();
  let end = from;
  let used = 0;
  while (end < text.length) {
    used += count(text.charCodeAt(end));
    if (used > tokens) break;
    end += 1;
  }
  if (end >= text.length) return text.length;
  const line = text.lastIndexOf('\n', end - 1) + 1;
  if (line > from + (end - from) / 2) return line;
  const next = Math.max(end, from + 1);
  return isLowSurrogate(text.charCodeAt(next)) ? next + 1 : next;
}

function isLowSurrogate(code: number): boolean {
  return code >= LOW_SURROGATE && code < SURROGATE_END;
}

function estimateCalls(message: ChatRequestMessage): number {
  if (!('tool_calls' in message)) return 0;
  return message.tool_calls.reduce(
    (sum, call) => sum + estimateText(call.function.name) + estimateText(call.function.arguments),
    0,
  );
}

function estimateContent(content: string | readonly ChatContentPart[] | null): number {
  if (content === null) return 0;
  if (typeof content === 'string') return estimateText(content);
  return content.reduce(
    (sum, part) => sum + (part.type === 'text' ? estimateText(part.text) : IMAGE_TOKENS),
    0,
  );
}

export function estimateMessages(messages: readonly ChatRequestMessage[]): number {
  return messages.reduce(
    (sum, message) =>
      sum + estimateContent(message.content) + estimateCalls(message) + MESSAGE_OVERHEAD,
    0,
  );
}

export function estimateTools(definitions: readonly unknown[]): number {
  return definitions.length === 0
    ? 0
    : estimateText(JSON.stringify(definitions)) + MESSAGE_OVERHEAD;
}

export interface SendBudget {
  readonly limit: number | null;
  readonly tools: number;
}

const NO_BUDGET: SendBudget = { limit: null, tools: 0 };

interface TokenEstimate {
  readonly items: ReadonlyMap<string, number>;
  readonly history: number;
  readonly total: number;
  readonly lastActual: number | null;
  readonly ratio: number;
  readonly drop: number;
  readonly kept: number;
  readonly summarized: number;
}

function actualOf(candidate: Candidate | undefined): number | null {
  if (candidate === undefined) return null;
  const prompt = candidate.usage?.prompt ?? candidate.spent?.lastPrompt;
  if (prompt !== undefined) return prompt;
  return candidate.end.kind === 'failed' ? (candidate.end.failure.overflow?.prompt ?? null) : null;
}

export interface Calibration {
  readonly ratio: number;
  readonly actual: number | null;
  readonly estimated: number;
}

export function calibration(
  chat: Chat,
  composition: PromptComposition,
  sources: PromptSources,
): Calibration {
  for (let index = chat.messages.length - 1; index >= 0; index -= 1) {
    const message = chat.messages[index];
    const candidate = message === undefined ? undefined : selectedCandidate(message);
    const actual = actualOf(candidate);
    if (message?.role !== 'assistant' || actual === null) continue;
    const upTo = { ...chat, messages: chat.messages.slice(0, index + 1) };
    const estimated =
      candidate?.sentEstimate ??
      estimateMessages(mergeParts(assembleParts(upTo, composition, sources), squashOf(sources)));
    return calibrationOf(actual, estimated);
  }
  return { ratio: 1, actual: null, estimated: 0 };
}

function squashOf(sources: PromptSources): boolean {
  return sources.squashSystem === true;
}

export function calibrationOf(actual: number, estimated: number): Calibration {
  const ratio = estimated <= 0 ? 1 : Math.min(MAX_RATIO, Math.max(MIN_RATIO, actual / estimated));
  return { ratio, actual, estimated };
}

export function predictTokens(estimate: number, { actual, estimated }: Calibration): number {
  if (actual === null) return estimate;
  if (estimate >= estimated) return actual + estimate - estimated;
  return (actual * estimate) / estimated;
}

function affordableEstimate(limit: number, { actual, estimated }: Calibration): number {
  if (actual === null) return limit;
  if (limit >= actual) return estimated + limit - actual;
  return (limit * estimated) / actual;
}

function rawEstimate(
  chat: Chat,
  composition: PromptComposition,
  sources: PromptSources,
  drop: number,
): number {
  return estimateMessages(
    mergeParts(assembleParts(chat, composition, sources, drop), squashOf(sources)),
  );
}

export interface SendInput {
  readonly chat: Chat;
  readonly composition: PromptComposition;
  readonly sources: PromptSources;
}

export function fitDrop(
  { chat, composition, sources }: SendInput,
  budget: SendBudget,
  known: Calibration = calibration(chat, composition, sources),
): number {
  if (budget.limit === null) return 0;
  const room = affordableEstimate(budget.limit, known) - budget.tools;
  const fits = (drop: number): boolean => rawEstimate(chat, composition, sources, drop) <= room;
  if (fits(0)) return 0;
  let low = 1;
  let high = droppableCount(chat);
  if (high === 0) return 0;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (fits(middle)) high = middle;
    else low = middle + 1;
  }
  return low;
}

interface SendPlan {
  readonly drop: number;
  readonly estimate: number;
}

export function planSend(
  send: SendInput,
  budget: SendBudget,
  known: Calibration = calibration(send.chat, send.composition, send.sources),
): SendPlan {
  const drop = fitDrop(send, budget, known);
  const estimate = rawEstimate(send.chat, send.composition, send.sources, drop);
  return { drop, estimate: estimate + budget.tools };
}

function leastEstimate({ chat, composition, sources }: SendInput, budget: SendBudget): number {
  return rawEstimate(chat, composition, sources, droppableCount(chat)) + budget.tools;
}

export function exceedsLimit(send: SendInput, budget: SendBudget): boolean {
  if (budget.limit === null) return false;
  const known = calibration(send.chat, send.composition, send.sources);
  return leastEstimate(send, budget) > affordableEstimate(budget.limit, known);
}

export function resultRoomOf(send: SendInput, budget: SendBudget, shares: number): number | null {
  if (budget.limit === null) return null;
  const known = calibration(send.chat, send.composition, send.sources);
  const room = affordableEstimate(budget.limit, known) - leastEstimate(send, budget);
  return Math.max(0, Math.floor(room / shares));
}

export function estimateChat(
  chat: Chat,
  composition: PromptComposition,
  sources: PromptSources = NO_SOURCES,
  budget: SendBudget = NO_BUDGET,
): TokenEstimate {
  const known = calibration(chat, composition, sources);
  const shaped = withPending(chat);
  const drop = fitDrop({ chat: shaped, composition, sources }, budget, known);
  const parts = assembleParts(shaped, composition, sources, drop);
  const items = new Map<string, number>();
  let history = 0;
  for (const part of parts) {
    const value =
      estimateText(part.content) + (part.images?.length ?? 0) * IMAGE_TOKENS + MESSAGE_OVERHEAD;
    if (part.itemId === null) history += value;
    else items.set(part.itemId, (items.get(part.itemId) ?? 0) + value);
  }
  const messages = estimateMessages(mergeParts(parts, squashOf(sources)));
  const whole = messages + budget.tools;
  const ratio = whole === 0 ? 1 : predictTokens(whole, known) / whole;
  const scale = (value: number): number => Math.round(value * ratio);
  return {
    items: new Map([...items].map(([id, value]) => [id, scale(value)])),
    history: scale(history),
    total: scale(messages),
    lastActual: known.actual,
    ratio,
    drop,
    kept: Math.max(0, shaped.messages.length - 1 - historyStartOf(shaped) - drop),
    summarized: summarizedCount(shaped) > purgedCount(shaped) ? summarizedCount(shaped) : 0,
  };
}

function withPending(chat: Chat): Chat {
  return isStreaming(chat) ? chat : { ...chat, messages: [...chat.messages, PENDING] };
}

const PENDING = {
  id: ':pending',
  role: 'assistant',
  candidates: [{ content: '', reasoning: '', end: { kind: 'streaming' } }],
  selected: 0,
} as const;

export function estimateMessage(text: string, ratio = 1): number {
  return text.length === 0 ? 0 : Math.round((estimateText(text) + MESSAGE_OVERHEAD) * ratio);
}
