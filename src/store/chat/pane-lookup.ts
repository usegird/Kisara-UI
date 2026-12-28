import { cardNumbersOf, type CardNumbers } from '@/graph/workflow-edit/card-numbers';
import { createDraft } from '@/graph/workflow-edit/edit-apply';
import type { EditDraft } from '@/graph/workflow-edit/edit-types';
import type { OtherTab } from '@/graph/workflow-edit/lookup';
import { proposalFaceOf } from '@/store/kit/proposal-face';
import { useDefinitionsStore } from '@/store/use-definitions-store';
import { comfyUrlOfTabId, useTabsStore } from '@/store/use-tabs-store';
import {
  useWorkflowProposalStore,
  type ProposalDecision,
} from '@/store/use-workflow-proposal-store';

export function currentDraft(tabId: string, cards: CardNumbers): EditDraft | null {
  const proposal = useWorkflowProposalStore.getState().proposals[tabId];
  if (proposal !== undefined) return { ...proposal.draft, cards };
  const tab = useTabsStore.getState().readTab(tabId);
  return tab?.workflow == null ? null : createDraft(tab.workflow, tab.appValues, cards);
}

export function shownNumbersOf(tabId: string): CardNumbers {
  const proposal = useWorkflowProposalStore.getState().proposals[tabId];
  const { definitions } = useDefinitionsStore.of(comfyUrlOfTabId(tabId)).getState();
  if (proposal !== undefined) return proposalFaceOf(proposal, definitions).numbers;
  const workflow = useTabsStore.getState().readTab(tabId)?.workflow;
  return workflow == null ? new Map() : cardNumbersOf(workflow);
}

export function otherTabsOf(tabId: string): OtherTab[] {
  const { tabs, readTab } = useTabsStore.getState();
  return tabs.flatMap(({ id, kind }): OtherTab[] => {
    const tab = id === tabId || kind !== 'workflow' ? null : readTab(id);
    if (tab?.workflow == null) return [];
    const { definitions } = useDefinitionsStore.of(comfyUrlOfTabId(id)).getState();
    const draft = createDraft(tab.workflow, tab.appValues);
    return [{ id, name: tab.name, draft, definitions }];
  });
}

const DECISION_TEXTS: Readonly<Record<ProposalDecision, string>> = {
  confirmed: 'The user confirmed the last proposal; it became the workflow.',
  discarded: 'The user discarded the last proposal; none of its edits exist.',
  partly: 'The user accepted some nodes of the last proposal and discarded the rest.',
};
const PARTLY_ACCEPTED =
  'The user already accepted some nodes of the open proposal; those are in the workflow.';

export function proposalNoteOf(tabId: string): string | undefined {
  const { proposals, decisions } = useWorkflowProposalStore.getState();
  const proposal = proposals[tabId];
  if (proposal !== undefined) return proposal.accepted === true ? PARTLY_ACCEPTED : undefined;
  const decision = decisions[tabId];
  return decision === undefined ? undefined : DECISION_TEXTS[decision];
}
