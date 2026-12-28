import { useCallback, useState } from 'react';

import { t } from '@/i18n';
import { formatComfyFailure } from '@/queue/comfy-failure-text';
import type { FailureCategory } from '@/queue/failure-category';
import { pngOutputsOf } from '@/queue/outputs';
import type { HistoryRun } from '@/queue/run-history-view';
import { readOne } from '@/store/kit/read-outcome';
import { openWorkflow } from '@/store/persist/workflow-file';
import { comfyPort } from '@/store/ports/comfy-port';
import { useComfyTarget } from '@/hooks/comfy/use-comfy-target';
import { useTabsStore } from '@/store/use-tabs-store';

interface OpenRunWorkflow {
  readonly open: (run: HistoryRun) => Promise<void>;
  readonly opening: boolean;
  readonly error: string | null;
  readonly clearError: () => void;
}

export function useOpenRunWorkflow(): OpenRunWorkflow {
  const baseUrl = useComfyTarget();
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const open = useCallback(
    async (run: HistoryRun): Promise<void> => {
      setOpening(true);
      setError(null);
      let failure: unknown = null;
      try {
        for (const file of pngOutputsOf(run.outputs)) {
          const read = await readOne(comfyPort().queue.fetchWorkflowFromImage(baseUrl, file));
          if (read.kind === 'failed' && isReason(read.category)) failure ??= read.error;
          if (read.kind !== 'found') continue;
          const workflow = read.value;
          useTabsStore.getState().prepareOpen();
          try {
            openWorkflow(workflow, run.entry.name ?? t('history.card.unnamed'));
            return;
          } catch {
          }
        }
        setError(
          failure === null
            ? t('history.detail.openFailed')
            : t('history.detail.readFailed', { error: formatComfyFailure(failure) }),
        );
      } finally {
        setOpening(false);
      }
    },
    [baseUrl],
  );

  const clearError = useCallback(() => setError(null), []);
  return { open, opening, error, clearError };
}

function isReason(category: FailureCategory): boolean {
  return category !== 'absent' && category !== 'aborted';
}
