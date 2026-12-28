import { useCallback, useState } from 'react';

import { withAppValue } from '@/graph/app-input-values';
import { useComfyTarget } from '@/hooks/comfy/use-comfy-target';
import { formatComfyFailure } from '@/queue/comfy-failure-text';
import { comfyPort } from '@/store/ports/comfy-port';
import { activeRunSource, submitRun, tabRunSource, type RunSource } from '@/store/run/run-submit';
import { useExecutionStore } from '@/store/use-execution-store';
import { useQueueStore } from '@/store/use-queue-store';
import { useSettingsStore } from '@/store/use-settings-store';
import { isLoadedTabLocked } from '@/store/use-workflow-proposal-store';

interface AppValueOverride {
  readonly promptNodeId: string;
  readonly widgetName: string;
  readonly value: unknown;
}

interface RunWorkflow {
  readonly run: () => Promise<void>;
  readonly runTab: (tabId: string) => Promise<string | null>;
  readonly runTabWith: (tabId: string, override: AppValueOverride) => Promise<string | null>;
  readonly interrupt: (promptId: string) => Promise<string | null>;
  readonly cancelQueued: (promptId: string) => Promise<string | null>;
  readonly busy: boolean;
}

export function useRunWorkflow(): RunWorkflow {
  const baseUrl = useComfyTarget();
  const clientId = useSettingsStore((state) => state.clientId);

  const [busy, setBusy] = useState(false);

  const submit = useCallback(
    async (source: RunSource | null): Promise<string | null> => {
      if (!source || baseUrl.length === 0 || clientId.length === 0) return null;
      setBusy(true);
      try {
        return await submitRun(source);
      } finally {
        setBusy(false);
      }
    },
    [baseUrl, clientId],
  );

  const run = useCallback(async () => {
    if (isLoadedTabLocked()) return;
    await submit(activeRunSource());
  }, [submit]);

  const runTab = useCallback((tabId: string) => submit(tabRunSource(tabId)), [submit]);

  const runTabWith = useCallback(
    (tabId: string, override: AppValueOverride) => {
      const source = tabRunSource(tabId);
      if (source === null) return Promise.resolve(null);
      const { promptNodeId, widgetName, value } = override;
      return submit({
        ...source,
        appValues: withAppValue(source.appValues, promptNodeId, widgetName, value),
      });
    },
    [submit],
  );

  const interrupt = useCallback(
    async (promptId: string) => {
      if (baseUrl.length === 0) return null;
      const execution = useExecutionStore.of(baseUrl);
      try {
        await comfyPort().run.interrupt(baseUrl, promptId);
      } catch (error) {
        return formatComfyFailure(error);
      }
      if (execution.getState().promptId === promptId) execution.getState().stop();
      await useQueueStore.of(baseUrl).getState().refresh(baseUrl);
      return null;
    },
    [baseUrl],
  );

  const cancelQueued = useCallback(
    async (promptId: string) => {
      if (baseUrl.length === 0) return null;
      try {
        await comfyPort().queue.deleteQueued(baseUrl, promptId);
      } catch (error) {
        return formatComfyFailure(error);
      }
      const execution = useExecutionStore.of(baseUrl).getState();
      if (execution.promptId === promptId && execution.status === 'queued') execution.stop();
      await useQueueStore.of(baseUrl).getState().refresh(baseUrl);
      return null;
    },
    [baseUrl],
  );

  return { run, runTab, runTabWith, interrupt, cancelQueued, busy };
}
