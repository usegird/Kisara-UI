import { catalogKeyOf } from '@/graph/image-catalog';
import type { OutputFileRef } from '@/port/files';
import { useComfyTarget } from '@/hooks/comfy/use-comfy-target';
import { selectCatalog, useImageFilesStore } from '@/store/use-image-files-store';

export function useImageGone(file: OutputFileRef): boolean {
  const baseUrl = useComfyTarget();
  return useImageFilesStore(
    (state) => selectCatalog(state, baseUrl).get(catalogKeyOf(file))?.goneAt !== undefined,
  );
}
