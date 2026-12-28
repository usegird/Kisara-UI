import { parseDiceRoll, ROLL_DICE_TOOL, rollDice } from '@/chat/dice-tool';
import { replaceLast, selectedCandidate, withCandidate } from '@/chat/edit';
import { resumeLast } from '@/chat/edit-calls';
import { canContinueAuto } from '@/chat/tool-rounds';
import type { Chat, EditCallRecord } from '@/chat/types';

export const MAX_DICE_ROLLS = 1;

export interface DiceRolled {
  readonly chat: Chat;
  readonly resume: boolean;
}

export function rollPendingDice(chat: Chat, random: () => number): DiceRolled | null {
  const last = chat.messages.at(-1);
  const candidate = last === undefined ? undefined : selectedCandidate(last);
  if (last?.role !== 'assistant' || candidate?.end.kind !== 'done') return null;
  const calls = candidate.editCalls ?? [];
  if (!calls.some(isPendingRoll)) return null;
  const rolled = calls.filter((call) => call.name === ROLL_DICE_TOOL && call.state !== 'pending');
  const faces = (call: EditCallRecord): Partial<EditCallRecord> => facesFor(call, random);
  if (canContinueAuto(rolled.length, MAX_DICE_ROLLS)) {
    return { chat: resumeLast(chat, isPendingRoll, faces), resume: true };
  }
  const settled = calls.map((call) =>
    isPendingRoll(call) ? { ...call, ...faces(call), state: 'approved' as const } : call,
  );
  const next = replaceLast(chat, (message) =>
    withCandidate(message, { ...candidate, editCalls: settled }),
  );
  return { chat: next, resume: false };
}

export function withDecidedFaces(chat: Chat, random: () => number): Chat | null {
  const last = chat.messages.at(-1);
  const candidate = last === undefined ? undefined : selectedCandidate(last);
  if (last?.role !== 'assistant' || candidate?.end.kind !== 'done') return null;
  const calls = candidate.editCalls ?? [];
  if (!calls.some(isPendingRoll)) return null;
  const decided = calls.map((call) =>
    isPendingRoll(call) ? { ...call, ...facesFor(call, random) } : call,
  );
  return replaceLast(chat, (message) =>
    withCandidate(message, { ...candidate, editCalls: decided }),
  );
}

export function pendingRollIds(chat: Chat | undefined): string[] {
  const last = chat?.messages.at(-1);
  const candidate = last === undefined ? undefined : selectedCandidate(last);
  if (last?.role !== 'assistant' || candidate?.end.kind !== 'done') return [];
  return (candidate.editCalls ?? []).filter(isPendingRoll).map((call) => call.id);
}

function facesFor(call: EditCallRecord, random: () => number): Partial<EditCallRecord> {
  if (call.faces !== undefined) return {};
  const roll = parseDiceRoll(call.arguments);
  return roll === null ? {} : { faces: rollDice(roll, random) };
}

function isPendingRoll(call: EditCallRecord): boolean {
  return call.name === ROLL_DICE_TOOL && call.state === 'pending';
}

export type DiceBodyPart =
  | { readonly kind: 'text'; readonly start: number; readonly text: string }
  | { readonly kind: 'dice'; readonly call: EditCallRecord };

export function diceBodyPartsOf(
  content: string,
  calls: readonly EditCallRecord[] | undefined,
): DiceBodyPart[] | null {
  const placed = (calls ?? [])
    .filter((call) => call.name === ROLL_DICE_TOOL && call.at !== undefined)
    .map((call) => ({ call, at: Math.min(call.at ?? 0, content.length) }))
    .sort((a, b) => a.at - b.at);
  if (placed.length === 0) return null;
  const parts: DiceBodyPart[] = [];
  let from = 0;
  for (const { call, at } of placed) {
    if (at > from) parts.push({ kind: 'text', start: from, text: content.slice(from, at) });
    parts.push({ kind: 'dice', call });
    from = at;
  }
  if (from < content.length) {
    parts.push({ kind: 'text', start: from, text: content.slice(from) });
  }
  return parts;
}
