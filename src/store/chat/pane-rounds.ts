import { NOT_RUN } from '@/chat/assemble-rounds';
import type { RoundCall } from '@/chat/round-types';
import { finishStream } from '@/chat/stream-receive';
import { resultRoomOf, type SendInput } from '@/chat/tokens';
import {
  canContinueAuto,
  grantRounds,
  holdRound,
  pendingRound,
  resumeRounds,
  roundGrantsOf,
  settledRoundCount,
  settleRound,
  takeRound,
} from '@/chat/tool-rounds';
import type { Chat } from '@/chat/types';
import type { LlmFailure } from '@/port/llm-port';
import { sentCardsOf } from '@/store/chat/pane-flow';
import { isWritingCall, runRoundCalls } from '@/store/chat/pane-tools';
import { paneBudget, sourcesOf } from '@/store/slices/chat-kit';
import { useSettingsStore } from '@/store/use-settings-store';

export interface PaneRoundAccess {
  readonly read: () => Chat | undefined;
  readonly write: (chat: Chat) => boolean;
  readonly resume: () => void;
  readonly hold: () => { readonly signal: AbortSignal; readonly release: () => void };
}

const SPARE_SHARES = 2;

const STOPPED: LlmFailure = { kind: 'stopped' };

export function finishPaneReply(access: PaneRoundAccess, failure: LlmFailure | null): void {
  const chat = access.read();
  if (chat === undefined) return;
  const taken = takeRound(chat, failure === null);
  if (failure !== null || pendingRound(taken) === null) {
    access.write(finishStream(taken, failure));
    return;
  }
  access.write(taken);
  void runPendingRound(access);
}

export function continuePaneRounds(access: PaneRoundAccess): void {
  const chat = access.read();
  const resumed = chat === undefined ? null : resumeRounds(grantRounds(holdRound(chat, false)));
  if (resumed === null) return;
  access.write(resumed);
  void runPendingRound(access);
}

export function endedRounds(chat: Chat): Chat {
  return holdRound(
    settleRound(chat, (call) => ({ ...call, result: NOT_RUN })),
    false,
  );
}

function roundLimit(chat: Chat): number {
  const max = useSettingsStore.getState().safeguards.llmToolRoundMax;
  return max * (1 + roundGrantsOf(chat));
}

async function runPendingRound(access: PaneRoundAccess): Promise<void> {
  const chat = access.read();
  if (chat === undefined) return;
  const pending = pendingRound(chat);
  const used = returnedCount(chat);
  const limit = roundLimit(chat);
  const goes = canContinueAuto(used, limit);
  const waiting = (pending?.calls ?? []).filter((call) => call.result === null);
  const calls = goes ? waiting : waiting.filter(isWritingCall);
  const { signal, release } = access.hold();
  const tabId = chat.workflowTabId ?? '';
  let done: readonly RoundCall[] = [];
  let failure: LlmFailure | null = null;
  try {
    const remaining = Math.max(0, limit - used - 1);
    const room = resultRoomOf(sendInputOf(chat), paneBudget(chat), remaining + SPARE_SHARES);
    done = await runRoundCalls(calls, { tabId, cards: sentCardsOf(chat), remaining, room, signal });
  } catch (error) {
    failure = { kind: 'bad-response', message: error instanceof Error ? error.message : undefined };
  } finally {
    release();
  }
  const current = access.read();
  if (current === undefined) return;
  if (signal.aborted || failure !== null) {
    access.write(finishStream(endedRounds(current), failure ?? STOPPED));
    return;
  }
  const results = new Map(done.map((call) => [call.id, call]));
  const settled = settleRound(current, (call) => results.get(call.id) ?? null);
  if (!goes) {
    access.write(holdRound(finishStream(settled, null), true));
    return;
  }
  const resumed = resumeRounds(settled);
  if (resumed !== null && access.write(resumed)) access.resume();
}

function sendInputOf(chat: Chat): SendInput {
  return { chat, composition: chat.prompt, sources: sourcesOf(chat) };
}

function returnedCount(chat: Chat): number {
  const rounds = settledRoundCount(chat);
  return pendingRound(chat) === null ? Math.max(0, rounds - 1) : rounds;
}
