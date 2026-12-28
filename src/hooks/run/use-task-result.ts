import { useEffect, useMemo, useState } from 'react';

import { t } from '@/i18n';
import type { OutputFileRef, OutputOwner, OutputText } from '@/port/files';
import type { HistoryDetail } from '@/port/history';
import type { RunFailure } from '@/port/run';
import { formatComfyFailure } from '@/queue/comfy-failure-text';
import { pickImage } from '@/queue/outputs';
import type { QueueTask } from '@/queue/queue-tasks';
import { readOne, type ReadOutcome } from '@/store/kit/read-outcome';
import { comfyPort } from '@/store/ports/comfy-port';

type EntryParts = Pick<TaskResult, 'texts' | 'owners' | 'failure' | 'skipped'>;

const NOTHING_FROM_ENTRY: EntryParts = {
  texts: [],
  owners: [],
  failure: null,
  skipped: [],
};

export interface TaskResult {
  readonly promptId: string;
  readonly nodes: Readonly<Record<string, unknown>> | null;
  readonly outputs: readonly OutputFileRef[];
  readonly texts: readonly OutputText[];
  readonly owners: readonly OutputOwner[];
  readonly fromImage: boolean;
  readonly failure: RunFailure | null;
  readonly skipped: readonly string[];
  readonly error: string | null;
}

interface TaskResultSource {
  readonly cached: unknown;
  readonly onDetail: (promptId: string, raw: unknown) => void;
  readonly rejected: boolean;
}

export function useTaskResult(
  task: QueueTask | null,
  baseUrl: string,
  { cached, onDetail, rejected }: TaskResultSource,
): TaskResult | null {
  const [result, setResult] = useState<TaskResult | null>(null);
  const promptId = task?.promptId ?? null;
  const firstImage = useMemo(() => pickImage(task?.outputs ?? []), [task]);

  useEffect(() => {
    if (promptId === null || baseUrl.length === 0) return;

    let alive = true;
    const load = async (): Promise<void> => {
      const kept = comfyPort().queue.entryNodesOf(cached);
      if (rejected || kept !== null) {
        setResult({
          promptId,
          nodes: kept,
          outputs: [],
          ...(rejected ? NOTHING_FROM_ENTRY : fromEntry(cached)),
          fromImage: false,
          error: null,
        });
        return;
      }

      const outcome = await readOne(comfyPort().queue.fetchHistoryItem(baseUrl, promptId));
      if (outcome.kind === 'found') {
        const detail = outcome.value;
        if (alive) {
          setResult({
            promptId,
            nodes: detail.nodes,
            outputs: detail.outputs,
            ...fromEntry(detail.entry),
            fromImage: false,
            error: null,
          });
          if (comfyPort().queue.entryNodesOf(detail.entry) !== null) {
            onDetail(promptId, detail.entry);
          }
        }
        return;
      }

      const nodes =
        firstImage === null
          ? null
          : await comfyPort().queue.fetchPromptFromImage(baseUrl, firstImage);
      if (!alive) return;

      if (nodes !== null) onDetail(promptId, { prompt: [null, promptId, nodes, {}, []] });

      setResult({
        promptId,
        nodes,
        outputs: [],
        texts: [],
        owners: [],
        fromImage: nodes !== null,
        failure: null,
        skipped: [],
        error: nodes === null ? missingText(outcome) : null,
      });
    };

    load().catch((cause: unknown) => {
      if (!alive) return;
      setResult({
        promptId,
        nodes: null,
        outputs: [],
        texts: [],
        owners: [],
        fromImage: false,
        failure: null,
        skipped: [],
        error: formatComfyFailure(cause),
      });
    });

    return () => {
      alive = false;
    };
  }, [promptId, baseUrl, firstImage, cached, onDetail, rejected]);

  return result !== null && result.promptId === promptId ? result : null;
}

function missingText(outcome: ReadOutcome<HistoryDetail>): string {
  return outcome.kind === 'failed'
    ? t('queue.detail.historyFailed', { error: formatComfyFailure(outcome.error) })
    : t('queue.detail.notFound');
}

function fromEntry(entry: unknown): EntryParts {
  const { queue } = comfyPort();
  return {
    texts: queue.entryTextsOf(entry),
    owners: queue.entryOutputsOf(entry),
    failure: queue.entryFailureOf(entry),
    skipped: queue.entryCachedOf(entry),
  };
}
