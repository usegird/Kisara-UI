import { historyKeyOf, isComposingKey } from '@/lib/text-entry';
import { useGraphStore } from '@/store/use-graph-store';

interface SingleLineEntry {
  readonly dirty: boolean;
  readonly commitDraft?: (() => void) | undefined;
  readonly resetDraft: () => void;
}

export function stepHistoryInField(
  event: React.KeyboardEvent<HTMLInputElement>,
  { dirty, commitDraft, resetDraft }: SingleLineEntry,
): void {
  const direction = isComposingKey(event) ? null : historyKeyOf(event);
  if (direction === null || (dirty && commitDraft === undefined)) return;

  if (!dirty) {
    const graph = useGraphStore.getState();
    if (direction === 'undo' ? graph.undo() : graph.redo()) event.preventDefault();
    return;
  }
  event.preventDefault();
  if (direction === 'redo') return;
  const { past } = useGraphStore.getState().history;
  commitDraft?.();
  if (useGraphStore.getState().history.past !== past) useGraphStore.getState().undo();
  resetDraft();
}
