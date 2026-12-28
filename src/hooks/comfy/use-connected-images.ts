import { useEffect } from 'react';

import {
  imageFileOfValue,
  inputImageDefinition,
  inputImageOptions,
  type ImageItem,
} from '@/graph/image-options';
import { needsOptions } from '@/graph/node-definition';
import { useComfyTarget } from '@/hooks/comfy/use-comfy-target';
import { useImageCatalog } from '@/hooks/comfy/use-image-catalog';
import { useImageUpload } from '@/hooks/comfy/use-image-upload';
import { t } from '@/i18n';
import { formatComfyFailure } from '@/queue/comfy-failure-text';
import { comfyPort } from '@/store/ports/comfy-port';
import { selectReachable, useConnectionStore } from '@/store/use-connection-store';
import { useDefinitionsStore } from '@/store/use-definitions-store';

const NO_ITEMS: readonly ImageItem[] = [];

export type ReadImage =
  { readonly ok: true; readonly file: File } | { readonly ok: false; readonly notice: string };

export interface ConnectedImages {
  readonly items: readonly ImageItem[];
  readonly srcOf: (value: string) => string | null;
  readonly onImageError: (item: ImageItem) => void;
  readonly read: (value: string) => Promise<ReadImage>;
  readonly refresh: {
    readonly loading: boolean;
    readonly disabled: boolean;
    readonly run: () => void;
  };
}

export function useConnectedImages(active: boolean): ConnectedImages {
  const target = useComfyTarget();
  const reachable = useConnectionStore(selectReachable);
  const baseUrl = reachable ? target : '';
  const source = useDefinitionsStore((state) =>
    active ? inputImageDefinition(state.definitions) : null,
  );
  const className = source?.name ?? null;
  const lacksOptions = source !== null && needsOptions(source);
  const ensureOptions = useDefinitionsStore((state) => state.ensureOptions);
  const upload = useImageUpload(className);
  const catalog = useImageCatalog(
    baseUrl,
    source === null ? null : inputImageOptions(source),
    active,
  );

  useEffect(() => {
    if (baseUrl.length === 0 || className === null || !lacksOptions) return;
    void ensureOptions(baseUrl, className);
  }, [baseUrl, className, lacksOptions, ensureOptions]);

  const read = async (value: string): Promise<ReadImage> => {
    const file = imageFileOfValue(value);
    if (file === null || baseUrl.length === 0) {
      return { ok: false, notice: t('imagePicker.upload.noConnection') };
    }
    const check = await catalog.checkPlace(value);
    if (check?.ok === false) return check;
    return comfyPort()
      .queue.fetchOutputImage(baseUrl, file)
      .then(
        ({ blob }): ReadImage => ({
          ok: true,
          file: new File([blob], file.filename, { type: blob.type }),
        }),
        (error: unknown): ReadImage => ({
          ok: false,
          notice: t('imagePicker.readFailed', { reason: formatComfyFailure(error) }),
        }),
      );
  };

  return {
    items: baseUrl.length === 0 ? NO_ITEMS : catalog.items,
    srcOf: upload.srcOf,
    onImageError: catalog.onImageError,
    read,
    refresh: {
      loading: upload.reloading,
      disabled: baseUrl.length === 0 || className === null,
      run: upload.reload,
    },
  };
}
