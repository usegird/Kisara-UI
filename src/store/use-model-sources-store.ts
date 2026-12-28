import { createStore } from 'zustand';

import { NO_MANAGER_MODELS, type ManagerModelList } from '@/graph/manager-models';
import { hostKeyOf } from '@/lib/remote-host';
import { formatComfyFailure } from '@/queue/comfy-failure-text';
import { isRetryableCategory } from '@/queue/failure-category';
import { categoryOf } from '@/store/kit/failure-category';
import { createTargetScoped } from '@/store/kit/target-scoped';
import { comfyPort } from '@/store/ports/comfy-port';

interface ModelSourcesState {
  readonly host: string | null;
  readonly list: ManagerModelList;
  readonly stale: boolean;
  readonly ensure: (baseUrl: string) => void;
  readonly invalidate: () => void;
}

export const useModelSourcesStore = createTargetScoped(() =>
  createStore<ModelSourcesState>()((set, get) => ({
    host: null,
    list: NO_MANAGER_MODELS,
    stale: false,
    ensure: (baseUrl) => {
      const host = hostKeyOf(baseUrl);
      const state = get();
      if (baseUrl.length === 0 || state.list.loading) return;
      if (state.host === host && !state.stale) return;
      const kept = state.host === host ? state.list.models : NO_MANAGER_MODELS.models;
      set({ host, stale: false, list: { models: kept, loading: true, error: null } });
      const done = (list: ManagerModelList, stale = false): void => {
        if (get().host === host) set({ list, stale });
      };
      void comfyPort()
        .manager.fetchModels(baseUrl, {})
        .then(
          (models) =>
            done(models === null ? NO_MANAGER_MODELS : { models, loading: false, error: null }),
          (error: unknown) =>
            done(
              { models: kept, loading: false, error: formatComfyFailure(error) },
              isRetryableCategory(categoryOf(error)),
            ),
        );
    },
    invalidate: () => set({ stale: true }),
  })),
);

export function selectManagerModels(
  state: Pick<ModelSourcesState, 'host' | 'list'>,
  baseUrl: string,
): ManagerModelList {
  return state.host === hostKeyOf(baseUrl) ? state.list : NO_MANAGER_MODELS;
}

export function forgetModelSources(): void {
  for (const [, store] of useModelSourcesStore.entries()) {
    store.setState({ host: null, list: NO_MANAGER_MODELS, stale: false });
  }
}
