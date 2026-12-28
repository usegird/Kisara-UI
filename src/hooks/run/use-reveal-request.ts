import { useEffect, useEffectEvent } from 'react';

import { openCardIdOf } from '@/graph/subgraph-level';
import type { NodeId } from '@/graph/types';
import { useActiveTabRun } from '@/hooks/run/use-active-tab-run';
import type { ExecutionError } from '@/queue/execution-state';
import { useRunReportStore } from '@/store/use-run-report-store';

const revealed = new WeakSet<ExecutionError>();

export function useRevealRequest(
  revealCard: (id: NodeId) => void,
  open: ReadonlySet<NodeId>,
): void {
  const reveal = useRunReportStore((state) => state.reveal);
  const clearReveal = useRunReportStore((state) => state.clearReveal);
  const error = useActiveTabRun((run) => run.error);

  useEffect(() => {
    if (reveal === null) return;
    revealCard(reveal.cardId);
    clearReveal();
  }, [reveal, revealCard, clearReveal]);

  const revealFailure = useEffectEvent((failure: ExecutionError, node: string) => {
    revealed.add(failure);
    const cardId = openCardIdOf(node, open);
    if (cardId !== null) revealCard(cardId);
  });

  useEffect(() => {
    if (error === null || error.node === null || revealed.has(error)) return;
    revealFailure(error, error.node);
  }, [error]);
}
