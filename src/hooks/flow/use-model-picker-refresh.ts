import { formatComfyFailure } from '@/queue/comfy-failure-text';
import { useComfyTarget } from '@/hooks/comfy/use-comfy-target';
import { useDefinitionsStore } from '@/store/use-definitions-store';
import { useModelFilesStore } from '@/store/use-model-files-store';

interface ModelPickerRefresh {
  readonly refresh: () => void;
  readonly optionsError: string | null;
}

export function useModelPickerRefresh(
  folder: string,
  className: string | null,
): ModelPickerRefresh {
  const baseUrl = useComfyTarget();
  const failure = useDefinitionsStore((state) =>
    className === null ? undefined : state.optionsErrors.get(className),
  );

  const refresh = (): void => {
    void useModelFilesStore
      .of(baseUrl)
      .getState()
      .refresh(baseUrl, folder)
      .then(() => {
        const listed = useModelFilesStore.of(baseUrl).getState().folders.get(folder)?.status === 'ready';
        if (!listed || className === null) return;
        return useDefinitionsStore.of(baseUrl).getState().reloadOptions(baseUrl, className);
      });
  };

  return { refresh, optionsError: failure === undefined ? null : formatComfyFailure(failure) };
}
