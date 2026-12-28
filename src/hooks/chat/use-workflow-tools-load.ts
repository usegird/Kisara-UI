import { useEffect } from 'react';

import { useComfyTarget } from '@/hooks/comfy/use-comfy-target';
import { useConnectionStore } from '@/store/use-connection-store';
import { useDefinitionsStore } from '@/store/use-definitions-store';
import { useTabsStore } from '@/store/use-tabs-store';
import { useWorkflowToolsStore } from '@/store/use-workflow-tools-store';

const RELOAD_DELAY_MS = 300;

export function useWorkflowToolsLoad(): void {
  const baseUrl = useComfyTarget();
  const connected = useConnectionStore((state) => state.status === 'connected');
  const ready = useDefinitionsStore((state) => state.definitions.size > 0);

  useEffect(() => {
    if (!connected || !ready || baseUrl.length === 0) return undefined;
    const reload = (): void => useWorkflowToolsStore.getState().refresh(baseUrl);
    reload();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const later = (): void => {
      clearTimeout(timer);
      timer = setTimeout(reload, RELOAD_DELAY_MS);
    };
    const offTabs = useTabsStore.subscribe((state, previous) => {
      if (state.tabs !== previous.tabs || state.snapshots !== previous.snapshots) later();
    });
    return () => {
      clearTimeout(timer);
      offTabs();
    };
  }, [baseUrl, connected, ready]);
}
