import { replaceLast, selectedCandidate, withCandidate } from '@/chat/edit';
import type { RoundCall, ToolRound } from '@/chat/round-types';
import { continueCandidate } from '@/chat/spent';
import type { Candidate, Chat } from '@/chat/types';

const GAP = '\n\n';

export function canContinueAuto(used: number, limit: number): boolean {
  return used < limit;
}

export function takeRound(chat: Chat, keep: boolean): Chat {
  return updateLast(chat, ({ toolCalls, ...rest }) => {
    if (toolCalls === undefined || toolCalls.length === 0 || !keep) return rest;
    const count = (rest.rounds ?? []).length;
    const calls = toolCalls.map((call, index): RoundCall => ({
      id: `call_${String(count)}_${String(index)}`,
      name: call.name,
      arguments: call.arguments,
      ...(call.signature === undefined ? {} : { signature: call.signature }),
      result: null,
    }));
    const round: ToolRound = { contentTo: rest.content.length, calls };
    return { ...rest, rounds: [...(rest.rounds ?? []), round] };
  });
}

export function pendingRound(chat: Chat | undefined): ToolRound | null {
  const last = lastCandidate(chat)?.rounds?.at(-1);
  return last?.calls.some((call) => call.result === null) === true ? last : null;
}

export function settledRoundCount(chat: Chat | undefined): number {
  const rounds = lastCandidate(chat)?.rounds ?? [];
  return rounds.filter((round) => round.calls.every((call) => call.result !== null)).length;
}

export function settleRound(chat: Chat, fill: (call: RoundCall) => RoundCall | null): Chat {
  return updateLast(chat, (candidate) => {
    const rounds = candidate.rounds;
    if (rounds === undefined) return candidate;
    const at = rounds.length - 1;
    return {
      ...candidate,
      rounds: rounds.map((round, index) =>
        index === at
          ? {
              ...round,
              calls: round.calls.map((call) =>
                call.result === null ? (fill(call) ?? call) : call,
              ),
            }
          : round,
      ),
    };
  });
}

export function holdRound(chat: Chat, held: boolean): Chat {
  return updateLast(chat, ({ held: before, ...rest }) => {
    void before;
    return held ? { ...rest, held: true } : rest;
  });
}

export function grantRounds(chat: Chat): Chat {
  return updateLast(chat, (candidate) => ({
    ...candidate,
    roundGrants: (candidate.roundGrants ?? 0) + 1,
  }));
}

export function roundGrantsOf(chat: Chat | undefined): number {
  return lastCandidate(chat)?.roundGrants ?? 0;
}

export function resumeRounds(chat: Chat): Chat | null {
  const candidate = lastCandidate(chat);
  const last = candidate?.rounds?.at(-1);
  if (candidate === undefined || last === undefined) return null;
  return updateLast(chat, (current) => {
    const kept = current.content.slice(0, last.contentTo).trimEnd();
    const content = kept.length > 0 ? `${kept}${GAP}` : '';
    return continueCandidate(current, content);
  });
}

export function canResumeRounds(chat: Chat | undefined): boolean {
  const candidate = lastCandidate(chat);
  const end = candidate?.end.kind;
  return (
    chat !== undefined &&
    (candidate?.rounds?.length ?? 0) > 0 &&
    pendingRound(chat) === null &&
    (end === 'failed' || end === 'stopped')
  );
}

function lastCandidate(chat: Chat | undefined): Candidate | undefined {
  const last = chat?.messages.at(-1);
  return last?.role === 'assistant' ? selectedCandidate(last) : undefined;
}

function updateLast(chat: Chat, update: (candidate: Candidate) => Candidate): Chat {
  return replaceLast(chat, (message) => {
    const candidate = selectedCandidate(message);
    if (message.role !== 'assistant' || candidate === undefined) return message;
    return withCandidate(message, update(candidate));
  });
}
