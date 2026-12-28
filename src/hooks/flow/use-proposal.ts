import { useShallow } from 'zustand/react/shallow';

import { isStreaming } from '@/chat/edit';
import type { NodeId, Workflow } from '@/graph/types';
import { withEnteredValues, type ValuePart } from '@/graph/widget-summary';
import type { RowChange } from '@/graph/workflow-edit/proposal-diff';
import { paneChatIdOf } from '@/store/chat/pane-chat';
import { proposalFaceOf, type ProposalFace } from '@/store/kit/proposal-face';
import { useAppValuesStore, type AppValues } from '@/store/use-app-values-store';
import { useChatStore } from '@/store/use-chat-store';
import { useDefinitionsStore } from '@/store/use-definitions-store';
import { useGraphStore } from '@/store/use-graph-store';
import { useTabsStore } from '@/store/use-tabs-store';
import {
  useWorkflowProposalStore,
  type WorkflowProposal,
} from '@/store/use-workflow-proposal-store';

export function useActiveProposal(): WorkflowProposal | undefined {
  const tabId = useTabsStore((state) => state.activeId);
  return useWorkflowProposalStore((state) => state.proposals[tabId]);
}

export function useProposalReceiving(): boolean {
  const tabId = useTabsStore((state) => state.activeId);
  return useChatStore((state) => {
    const chatId = paneChatIdOf(state.chats, tabId);
    const chat = chatId === undefined ? undefined : state.chats[chatId];
    return chat !== undefined && isStreaming(chat);
  });
}

export function useProposalFace(): ProposalFace | null {
  const proposal = useActiveProposal();
  const definitions = useDefinitionsStore((state) => state.definitions);
  return proposal === undefined ? null : proposalFaceOf(proposal, definitions);
}

export function useRowChange(nodeId: NodeId, input: string): RowChange | undefined {
  const tabId = useTabsStore((state) => state.activeId);
  const definitions = useDefinitionsStore((state) => state.definitions);
  return useWorkflowProposalStore((state) => {
    const proposal = state.proposals[tabId];
    if (proposal === undefined) return undefined;
    const change = proposalFaceOf(proposal, definitions).diff.nodes.get(nodeId);
    return change?.rows.find((row) => row.input === input);
  });
}

export function useShownWorkflow(): Workflow | null {
  const workflow = useGraphStore((state) => state.workflow);
  return useProposalFace()?.workflow ?? workflow;
}

interface ShownProposal {
  readonly workflow: Workflow | null;
  readonly face: ProposalFace | null;
}

export function useShownProposal(): ShownProposal {
  const base = useGraphStore((state) => state.workflow);
  const face = useProposalFace();
  return { workflow: face?.workflow ?? base, face };
}

export function useShownAppValue(promptNodeId: string, widgetName: string): unknown {
  const proposal = useActiveProposal();
  const own = useAppValuesStore((state) => state.values.get(promptNodeId)?.[widgetName]);
  if (proposal === undefined) return own;
  return proposal.draft.values.get(promptNodeId)?.[widgetName];
}

export function useShownValues(parts: readonly ValuePart[]): readonly ValuePart[] {
  const tabId = useTabsStore((state) => state.activeId);
  const own = useAppValuesStore(useShallow((state) => enteredOf(parts, state.values)));
  const proposed = useWorkflowProposalStore(
    useShallow((state) => {
      const proposal = state.proposals[tabId];
      return proposal === undefined ? null : enteredOf(parts, proposal.draft.values);
    }),
  );
  return withEnteredValues(parts, proposed ?? own);
}

function enteredOf(parts: readonly ValuePart[], values: AppValues): unknown[] {
  return parts.map(({ app }) =>
    app === undefined ? undefined : values.get(app.promptNodeId)?.[app.widgetName],
  );
}
