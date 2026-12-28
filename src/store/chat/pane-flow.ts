import { selectedCandidate, withCandidate } from '@/chat/edit';
import type { PromptSources } from '@/chat/macros';
import type { SentFlow } from '@/chat/round-types';
import { estimateText, resultRoomOf, type SendBudget } from '@/chat/tokens';
import type { Chat } from '@/chat/types';
import type { CardNumbers } from '@/graph/workflow-edit/card-numbers';
import { workflowPart } from '@/graph/workflow-edit/lookup-workflow';
import { packPart } from '@/graph/workflow-edit/result-pack';
import { LOOKUP_SCOPES } from '@/graph/workflow-edit/scopes';
import { paneSourcesOf } from '@/store/chat/pane-chat';
import { currentDraft, proposalNoteOf, shownNumbersOf } from '@/store/chat/pane-lookup';
import { scopesOfTab, useChatPaneStore } from '@/store/use-chat-pane-store';
import { useDefinitionsStore } from '@/store/use-definitions-store';
import { useSettingsStore } from '@/store/use-settings-store';
import { comfyUrlOfTabId } from '@/store/use-tabs-store';
import { useWorkflowProposalStore } from '@/store/use-workflow-proposal-store';

const MAX_FLOW_TOKENS = 4000;
const TEXT_LENGTH = 2000;
const SPARE_SHARES = 2;

export function paneSendSourcesOf(chat: Chat, budget: SendBudget): PromptSources {
  const base = paneSourcesOf(chat.workflowTabId ?? '');
  const kept = keptFlowOf(chat);
  const allowed = base.allowedScopes ?? [];
  const usable = kept?.scopes.every((scope) => allowed.includes(scope)) === true;
  const flow = usable ? kept : currentFlowOf(chat, base, budget);
  return flow === null || flow === undefined ? base : { ...base, flowText: flow.text };
}

export function withSentFlow(chat: Chat, budget: SendBudget): Chat {
  const last = chat.messages.at(-1);
  const candidate = last === undefined ? undefined : selectedCandidate(last);
  if (chat.workflowTabId === undefined || last === undefined || candidate === undefined) {
    return chat;
  }
  if (candidate.cards !== undefined) return chat;
  const cards = shownNumbersOf(chat.workflowTabId);
  const flow = currentFlowOf(chat, paneSourcesOf(chat.workflowTabId), budget) ?? undefined;
  return {
    ...chat,
    messages: [...chat.messages.slice(0, -1), withCandidate(last, { ...candidate, cards, flow })],
  };
}

export function sentCardsOf(chat: Chat): CardNumbers {
  const last = chat.messages.at(-1);
  const candidate = last === undefined ? undefined : selectedCandidate(last);
  if (candidate?.end.kind !== 'streaming' || candidate.cards === undefined) {
    return shownNumbersOf(chat.workflowTabId ?? '');
  }
  const calls = (candidate.rounds ?? []).flatMap((round) => round.calls);
  return calls.some((call) => call.startsOver === true) ? new Map() : candidate.cards;
}

function keptFlowOf(chat: Chat): SentFlow | undefined {
  const last = chat.messages.at(-1);
  const candidate = last === undefined ? undefined : selectedCandidate(last);
  return candidate?.end.kind === 'streaming' ? candidate.flow : undefined;
}

function currentFlowOf(chat: Chat, base: PromptSources, budget: SendBudget): SentFlow | null {
  const tabId = chat.workflowTabId ?? '';
  const scopes = scopesOfTab(useChatPaneStore.getState(), tabId);
  const draft = scopes.flow ? currentDraft(tabId, sentCardsOf(chat)) : null;
  if (draft === null) return null;
  const { definitions } = useDefinitionsStore.of(comfyUrlOfTabId(tabId)).getState();
  const part = workflowPart(
    {
      draft,
      definitions,
      showsText: scopes.values,
      textLength: scopes.values ? TEXT_LENGTH : undefined,
    },
    [],
  );
  const shares = useSettingsStore.getState().safeguards.llmToolRoundMax + SPARE_SHARES;
  const room = resultRoomOf({ chat, composition: chat.prompt, sources: base }, budget, shares);
  const left = Math.min(MAX_FLOW_TOKENS, room ?? MAX_FLOW_TOKENS);
  const { body } = packPart(part, { left }, estimateText);
  const note = proposalNoteOf(tabId);
  const isOpen = useWorkflowProposalStore.getState().proposals[tabId] !== undefined;
  const text = JSON.stringify({
    ...(isOpen ? { state: 'open proposal, not confirmed by the user yet' } : {}),
    ...(note === undefined ? {} : { proposal: note }),
    ...body,
  });
  return { text, scopes: LOOKUP_SCOPES.filter((scope) => isFlowScope(scope) && scopes[scope]) };
}

function isFlowScope(scope: string): boolean {
  return scope === 'flow' || scope === 'values';
}
