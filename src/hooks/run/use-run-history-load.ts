import { useEffect } from 'react';
import { useShallow } from 'zustand/react/shallow';

import { CHECKPOINT_FOLDER, DIFFUSION_MODEL_FOLDER, LORA_FOLDER } from '@/graph/model-files';
import { targetKeyOf } from '@/store/use-comfy-targets-store';
import { useConnectionStore } from '@/store/use-connection-store';
import { useModelFilesStore } from '@/store/use-model-files-store';
import { useRunHistoryStore } from '@/store/use-run-history-store';
import { useTabsStore, type TabsState } from '@/store/use-tabs-store';

export function useRunHistoryLoad(baseUrl: string): void {
  const connected = useConnectionStore.useOf(baseUrl, (state) => state.status === 'connected');
  const load = useRunHistoryStore.useOf(baseUrl, (state) => state.load);
  const ensureModels = useModelFilesStore.useOf(baseUrl, (state) => state.ensure);

  useEffect(() => {
    if (!connected) return;
    void load(baseUrl);
    for (const folder of [LORA_FOLDER, CHECKPOINT_FOLDER, DIFFUSION_MODEL_FOLDER]) {
      void ensureModels(baseUrl, folder);
    }
  }, [connected, baseUrl, load, ensureModels]);

  const sessions = useTabsStore(useShallow((state) => sessionsAt(state, baseUrl)));
  const loadSession = useRunHistoryStore.useOf(baseUrl, (state) => state.loadSession);
  useEffect(() => {
    if (!connected) return;
    for (const session of sessions) void loadSession(baseUrl, session);
  }, [connected, baseUrl, sessions, loadSession]);
}

function sessionsAt(state: TabsState, baseUrl: string): string[] {
  return state.tabs.flatMap((tab) =>
    tab.kind === 'workflow' && tab.runSession !== undefined && targetKeyOf(tab.comfyUrl) === baseUrl
      ? [tab.runSession]
      : [],
  );
}
