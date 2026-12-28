import { appInputOrder } from '@/graph/app-input-order';
import { openSubgraphIds, withOpenSubgraphs } from '@/graph/subgraph-level';
import type { NodeId, Workflow } from '@/graph/types';
import { acceptedNodesOf, withAcceptedNodes } from '@/graph/workflow-edit/proposal-accept';
import { proposalDiff, type ProposalSide } from '@/graph/workflow-edit/proposal-diff';
import { movePaneChat, paneChatIdOf } from '@/store/chat/pane-chat';
import { useAppValuesStore } from '@/store/use-app-values-store';
import { useChatStore } from '@/store/use-chat-store';
import { useDefinitionsStore } from '@/store/use-definitions-store';
import { useGraphStore } from '@/store/use-graph-store';
import { comfyUrlOfTabId, useTabsStore } from '@/store/use-tabs-store';
import {
  useWorkflowProposalStore,
  type WorkflowProposal,
} from '@/store/use-workflow-proposal-store';

type ConfirmOutcome = 'done' | 'changed' | 'none';

export function confirmProposal(): ConfirmOutcome {
  const tabId = useTabsStore.getState().activeId;
  const proposal = useWorkflowProposalStore.getState().proposals[tabId];
  if (proposal === undefined) return 'none';
  endPaneRounds(tabId);
  if (proposal.newName !== null) {
    openNewWorkflow(tabId, proposal, proposal.newName);
    return 'done';
  }
  const current = useGraphStore.getState().workflow;
  if (current === null || proposal.base === null || !isSameShape(proposal.base, current)) {
    return 'changed';
  }
  useWorkflowProposalStore.getState().remove(tabId, 'confirmed');
  const next = withOpenSubgraphs(proposal.draft.workflow, openSubgraphIds(current));
  useGraphStore.getState().replaceWorkflow(next, useAppValuesStore.getState().values);
  useAppValuesStore.getState().restore(proposal.draft.values);
  return 'done';
}

interface AcceptOutcome {
  readonly outcome: ConfirmOutcome;
  readonly nodes: ReadonlySet<NodeId>;
}

export function acceptProposalNode(nodeId: NodeId): AcceptOutcome {
  const tabId = useTabsStore.getState().activeId;
  const proposal = useWorkflowProposalStore.getState().proposals[tabId];
  const nodes: ReadonlySet<NodeId> = new Set();
  if (proposal === undefined || proposal.newName !== null) return { outcome: 'none', nodes };
  const { base, baseValues, draft } = proposal;
  const current = useGraphStore.getState().workflow;
  if (current === null || base === null || !isSameShape(base, current)) {
    return { outcome: 'changed', nodes };
  }
  const { definitions } = useDefinitionsStore.of(comfyUrlOfTabId(tabId)).getState();
  const accepted = acceptedNodesOf(base, draft.workflow, nodeId);
  const merge = (side: ProposalSide): ProposalSide =>
    withAcceptedNodes(side, draft, accepted, definitions);

  const rest = merge({ workflow: base, values: baseValues });
  const { counts } = proposalDiff(rest, draft, definitions);
  if (counts.added + counts.changed + counts.removed === 0) {
    return { outcome: confirmProposal(), nodes: accepted };
  }
  const shown = merge({ workflow: current, values: useAppValuesStore.getState().values });
  const next = withOpenSubgraphs(shown.workflow, openSubgraphIds(current));
  const { put, remove } = useWorkflowProposalStore.getState();
  remove(tabId);
  useGraphStore.getState().replaceWorkflow(next, useAppValuesStore.getState().values);
  useAppValuesStore.getState().restore(shown.values);
  put(tabId, { ...proposal, base: rest.workflow, baseValues: rest.values, accepted: true });
  return { outcome: 'done', nodes: accepted };
}

export function discardProposal(tabId: string): void {
  const chatId = paneChatIdOf(useChatStore.getState().chats, tabId);
  if (chatId !== undefined) useChatStore.getState().stop(chatId);
  endPaneRounds(tabId);
  const { proposals, remove } = useWorkflowProposalStore.getState();
  remove(tabId, proposals[tabId]?.accepted === true ? 'partly' : 'discarded');
}

function endPaneRounds(tabId: string): void {
  const chatId = paneChatIdOf(useChatStore.getState().chats, tabId);
  if (chatId !== undefined) useChatStore.getState().endRounds(chatId);
}

function openNewWorkflow(tabId: string, proposal: WorkflowProposal, name: string): void {
  useWorkflowProposalStore.getState().remove(tabId, 'confirmed');
  const url = comfyUrlOfTabId(tabId);
  if (useGraphStore.getState().workflow !== null) {
    const fresh = useTabsStore.getState().addTab();
    useTabsStore.getState().setTabComfyUrl(fresh, url);
    movePaneChat(tabId, fresh);
    useWorkflowProposalStore.getState().moveDecision(tabId, fresh);
  }
  useGraphStore.getState().loadWorkflow(proposal.draft.workflow, name);
  useAppValuesStore.getState().restore(proposal.draft.values);
  useGraphStore.getState().markDirty();
}

function isSameShape(base: Workflow, current: Workflow): boolean {
  return base === current || shapeOf(base) === shapeOf(current);
}

function shapeOf(workflow: Workflow): string {
  const nodes = workflow.nodes.map((node) => [node.id, node.type, node.title, node.mode]);
  return JSON.stringify([nodes, workflow.links, workflow.groups, appInputOrder(workflow)]);
}
