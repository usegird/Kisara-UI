import { openCardIdOf, openSubgraphIds } from '@/graph/subgraph-level';
import { proposalFaceOf } from '@/store/kit/proposal-face';
import { useDefinitionsStore } from '@/store/use-definitions-store';
import { useGraphStore } from '@/store/use-graph-store';
import { useRunReportStore } from '@/store/use-run-report-store';
import { comfyUrlOfTabId, useTabsStore } from '@/store/use-tabs-store';
import { useWorkflowProposalStore } from '@/store/use-workflow-proposal-store';

export function revealNodeRef(ref: string): void {
  const tabId = useTabsStore.getState().activeId;
  const proposal = useWorkflowProposalStore.getState().proposals[tabId];
  const workflow =
    proposal === undefined
      ? useGraphStore.getState().workflow
      : proposalFaceOf(
          proposal,
          useDefinitionsStore.of(comfyUrlOfTabId(tabId)).getState().definitions,
        ).workflow;
  if (workflow === null) return;
  const cardId = openCardIdOf(ref, new Set(openSubgraphIds(workflow)));
  if (cardId !== null) useRunReportStore.getState().requestReveal(cardId);
}
