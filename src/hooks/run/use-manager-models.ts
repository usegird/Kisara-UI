import { useEffect } from 'react';

import type { ManagerModelList } from '@/graph/manager-models';
import { useComfyTarget } from '@/hooks/comfy/use-comfy-target';
import { useConnectionStore } from '@/store/use-connection-store';
import { selectManagerModels, useModelSourcesStore } from '@/store/use-model-sources-store';

export function useManagerModels(needed: boolean): ManagerModelList {
  const baseUrl = useComfyTarget();
  const connected = useConnectionStore((state) => state.status === 'connected');
  const models = useModelSourcesStore((state) => selectManagerModels(state, baseUrl));
  const ensure = useModelSourcesStore((state) => state.ensure);

  useEffect(() => {
    if (needed && connected) ensure(baseUrl);
  }, [needed, connected, baseUrl, ensure]);

  return models;
}
