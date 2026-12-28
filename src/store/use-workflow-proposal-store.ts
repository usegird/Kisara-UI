import { create } from 'zustand';

import type { Workflow } from '@/graph/types';
import type { AppInputValues, EditDraft } from '@/graph/workflow-edit/edit-types';
import { omitKey } from '@/lib/own-key';
import { loadedTabId } from '@/store/kit/page-sessions';

export interface WorkflowProposal {
  readonly base: Workflow | null;
  readonly baseValues: AppInputValues;
  readonly draft: EditDraft;
  readonly newName: string | null;
  readonly accepted?: true | undefined;
}

export type ProposalDecision = 'confirmed' | 'discarded' | 'partly';

interface WorkflowProposalState {
  readonly proposals: Readonly<Record<string, WorkflowProposal>>;
  readonly decisions: Readonly<Record<string, ProposalDecision>>;
  readonly put: (tabId: string, proposal: WorkflowProposal) => void;
  readonly remove: (tabId: string, decision?: ProposalDecision) => void;
  readonly moveDecision: (from: string, to: string) => void;
  readonly forget: (tabId: string) => void;
}

export const useWorkflowProposalStore = create<WorkflowProposalState>()((set) => ({
  proposals: {},
  decisions: {},
  put: (tabId, proposal) =>
    set((state) => ({
      proposals: { ...state.proposals, [tabId]: proposal },
      decisions: omitKey(state.decisions, tabId),
    })),
  remove: (tabId, decision) =>
    set((state) => ({
      proposals: omitKey(state.proposals, tabId),
      decisions:
        decision === undefined ? state.decisions : { ...state.decisions, [tabId]: decision },
    })),
  moveDecision: (from, to) =>
    set((state) => {
      const decision = state.decisions[from];
      if (decision === undefined) return state;
      return { decisions: { ...omitKey(state.decisions, from), [to]: decision } };
    }),
  forget: (tabId) =>
    set((state) => ({
      proposals: omitKey(state.proposals, tabId),
      decisions: omitKey(state.decisions, tabId),
    })),
}));

export function isLoadedTabLocked(): boolean {
  return useWorkflowProposalStore.getState().proposals[loadedTabId()] !== undefined;
}
