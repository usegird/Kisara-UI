import { ArrowDown, ArrowUp, Check, TriangleAlert, Undo2 } from 'lucide-react';
import { useState } from 'react';

import { useEmbedAnchors } from '@/components/ui/embed-anchors';
import { decisionButton, SMALL_ICON_BUTTON, smallButton } from '@/components/ui/small-button';
import { toastError, toastSuccess } from '@/components/ui/toast-manager';
import { orderedNodeIds } from '@/graph/order';
import type { ApiPromptDiagnostic } from '@/graph/to-api-prompt';
import type { NodeId } from '@/graph/types';
import { cardOfRef, type CardNumbers } from '@/graph/workflow-edit/card-numbers';
import type { ProposalDiff } from '@/graph/workflow-edit/proposal-diff';
import { useActiveProposal, useProposalReceiving } from '@/hooks/flow/use-proposal';
import { useAnchorRects, type Rects } from '@/hooks/ui/use-anchor-registry';
import { useNarrowScreen } from '@/hooks/ui/use-narrow-screen';
import { t } from '@/i18n';
import { guardPress } from '@/lib/press-guard';
import { confirmProposal, discardProposal } from '@/store/chat/proposal-decide';
import { proposalFaceOf, type ProposalFace } from '@/store/kit/proposal-face';
import { useDefinitionsStore } from '@/store/use-definitions-store';
import { useRunReportStore } from '@/store/use-run-report-store';
import { useSettingsStore } from '@/store/use-settings-store';
import { useTabsStore } from '@/store/use-tabs-store';
import type { WorkflowProposal } from '@/store/use-workflow-proposal-store';

const BAR_GAP = 8;

export function ProposalBar(): React.ReactElement {
  const tabId = useTabsStore((state) => state.activeId);
  const proposal = useActiveProposal();
  const definitions = useDefinitionsStore((state) => state.definitions);
  const face = proposal === undefined ? null : proposalFaceOf(proposal, definitions);
  return (
    <>
      <p className="sr-only" aria-live="polite">
        {face === null ? '' : t('proposal.counts', face.diff.counts)}
      </p>
      {proposal === undefined || face === null ? null : (
        <OpenBar key={tabId} tabId={tabId} proposal={proposal} face={face} />
      )}
    </>
  );
}

interface OpenBarProps {
  readonly tabId: string;
  readonly proposal: WorkflowProposal;
  readonly face: ProposalFace;
}

function OpenBar({ tabId, proposal, face }: OpenBarProps): React.ReactElement {
  const { diff, numbers, problems, workflow } = face;
  const receiving = useProposalReceiving();
  const covered = useCoveredWidth();
  const [problemsOpen, setProblemsOpen] = useState(false);
  const onConfirm = (): void => {
    const outcome = confirmProposal();
    if (outcome === 'changed') toastError(t('proposal.changedMeanwhile'));
    else if (outcome === 'done') toastSuccess(t('proposal.done'));
  };
  return (
    <section
      className="bg-pane mx-2 mt-2 shrink-0 rounded-md border px-2 py-1.5 text-xs"
      style={covered === 0 ? undefined : { marginRight: covered + BAR_GAP }}
      aria-label={t('proposal.region')}
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {proposal.newName === null ? (
          <ChangeSteps stops={stopsOf(diff, orderedNodeIds(workflow))} />
        ) : null}
        <span className="font-medium tabular-nums">
          {proposal.newName === null
            ? t('proposal.counts', diff.counts)
            : t('proposal.isNew', { name: proposal.newName })}
        </span>
        <span className="flex items-center gap-1.5">
          <button
            type="button"
            className={decisionButton({ tone: 'accept' })}
            disabled={receiving}
            title={receiving ? t('proposal.receiving') : undefined}
            onClick={guardPress('proposal-confirm', onConfirm)}
          >
            <Check className="size-3.5" aria-hidden />
            {t('proposal.confirm')}
          </button>
          <button
            type="button"
            className={decisionButton({ tone: 'discard' })}
            onClick={guardPress('proposal-discard', () => discardProposal(tabId))}
          >
            <Undo2 className="size-3.5" aria-hidden />
            {t('proposal.discard')}
          </button>
        </span>
        {problems.length === 0 ? null : (
          <button
            type="button"
            className={smallButton()}
            aria-expanded={problemsOpen}
            onClick={() => setProblemsOpen(!problemsOpen)}
          >
            <TriangleAlert className="size-3.5" aria-hidden />
            {t('proposal.problems', { count: problems.length })}
          </button>
        )}
        {receiving ? (
          <span className="text-muted-foreground">{t('proposal.receiving')}</span>
        ) : null}
      </div>
      {problemsOpen && problems.length > 0 ? (
        <ul className="mt-1.5 max-h-32 list-disc overflow-y-auto pl-5">
          {problems.map((problem) => (
            <li key={`${problem.code}:${problem.nodeId}:${problem.message}`}>
              {problemText(problem, numbers)}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function useCoveredWidth(): number {
  const narrow = useNarrowScreen();
  const beside = useSettingsStore((state) => state.sidePanelDock) === 'right' && !narrow;
  return useAnchorRects(useEmbedAnchors(), (rects) => (beside ? coveredWidthOf(rects) : 0));
}

function coveredWidthOf(rects: Rects): number {
  const pane = rects.get('chatPane');
  const body = rects.get('comfyBody');
  if (pane === undefined || body === undefined || pane.left >= body.right) return 0;
  return Math.round(body.right - pane.left);
}

function problemText(
  { nodeId, classType, message }: ApiPromptDiagnostic,
  numbers: CardNumbers,
): string {
  const node = [cardOfRef(numbers, nodeId), classType].filter((part) => part).join(' ');
  return node.length === 0 ? message : `${node}: ${message}`;
}

function ChangeSteps({ stops }: { readonly stops: readonly NodeId[] }): React.ReactElement | null {
  const [current, setCurrent] = useState<NodeId | null>(null);
  if (stops.length === 0) return null;
  const step = (delta: 1 | -1): void => {
    const at = current === null ? -1 : stops.indexOf(current);
    const from = at < 0 && delta < 0 ? 0 : at;
    const next = stops[(from + delta + stops.length) % stops.length];
    if (next === undefined) return;
    setCurrent(next);
    useRunReportStore.getState().requestReveal(next);
  };
  return (
    <span className="flex">
      <button
        type="button"
        className={SMALL_ICON_BUTTON}
        aria-label={t('proposal.previous')}
        title={t('proposal.previous')}
        onClick={() => step(-1)}
      >
        <ArrowUp className="size-4" aria-hidden />
      </button>
      <button
        type="button"
        className={SMALL_ICON_BUTTON}
        aria-label={t('proposal.next')}
        title={t('proposal.next')}
        onClick={() => step(1)}
      >
        <ArrowDown className="size-4" aria-hidden />
      </button>
    </span>
  );
}

function stopsOf(diff: ProposalDiff, order: readonly NodeId[]): NodeId[] {
  const outer = order.filter((id) => diff.nodes.has(id));
  const known = new Set(outer);
  return [...outer, ...[...diff.nodes.keys()].filter((id) => !known.has(id))];
}
