import type { CardActions } from '@/components/comfy/flow/use-card-actions';
import { useCardClipboard } from '@/hooks/flow/use-card-clipboard';
import { useCardShortcuts } from '@/hooks/flow/use-card-shortcuts';

export function useCardKeys(actions: CardActions, locked: boolean): void {
  useCardClipboard(locked ? ignoreEdit : actions.pasteCard);
  useCardShortcuts(locked ? ignoreEdit : actions.deleteSelected);
}

function ignoreEdit(): void {
}
