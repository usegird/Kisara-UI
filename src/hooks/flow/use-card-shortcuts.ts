import { useEffect } from 'react';

import { isTextOrDialogTarget } from '@/hooks/flow/use-card-clipboard';
import { historyKeyOf } from '@/lib/text-entry';
import { useGraphStore } from '@/store/use-graph-store';

export function useCardShortcuts(deleteSelected: () => void): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.defaultPrevented || isTextOrDialogTarget(event.target)) return;

      const history = historyKeyOf(event);
      if (history !== null) {
        event.preventDefault();
        const graph = useGraphStore.getState();
        if (history === 'undo') graph.undo();
        else graph.redo();
        return;
      }

      const plain = !(event.ctrlKey || event.metaKey || event.altKey || event.shiftKey);
      if (event.key !== 'Delete' || !plain) return;
      const { selectedLinkId, selectedNodeIds, disconnectLinks } = useGraphStore.getState();
      if (selectedLinkId !== null) {
        event.preventDefault();
        disconnectLinks([selectedLinkId]);
        return;
      }
      if (selectedNodeIds.length === 0) return;
      event.preventDefault();
      deleteSelected();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [deleteSelected]);
}
