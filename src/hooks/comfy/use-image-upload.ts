import { useState } from 'react';

import { imageFileOfValue } from '@/graph/image-options';
import { t } from '@/i18n';
import { IMAGE_FILE_MAX_BYTES, isTooLarge, wholeMegabytes } from '@/lib/file-size';
import { formatComfyFailure } from '@/queue/comfy-failure-text';
import { comfyPort } from '@/store/ports/comfy-port';
import { useComfyTarget } from '@/hooks/comfy/use-comfy-target';
import { selectReachable, useConnectionStore } from '@/store/use-connection-store';
import { useDefinitionsStore } from '@/store/use-definitions-store';
import { useImageFilesStore } from '@/store/use-image-files-store';

export type UploadOutcome =
  | {
      readonly ok: true;
      readonly value: string;
      readonly notice: string | null;
    }
  | { readonly ok: false; readonly notice: string };

export interface ImageUpload {
  readonly uploading: boolean;
  readonly reloading: boolean;
  readonly baseUrl: string;
  readonly srcOf: (value: string) => string | null;
  readonly upload: (files: readonly File[]) => Promise<UploadOutcome>;
  readonly saveToInput: (value: string) => Promise<UploadOutcome>;
  readonly reload: () => void;
}

function reasonOf(error: unknown): string {
  return formatComfyFailure(error);
}

const TEMP_SUBFOLDER = 'kisara';

async function placeImage(baseUrl: string, file: File): Promise<string> {
  const value = await comfyPort().inputImages.uploadTemp(baseUrl, file, TEMP_SUBFOLDER);
  useImageFilesStore.of(baseUrl).getState().noteUpload(baseUrl, value, Date.now());
  return value;
}

async function copyToInput(baseUrl: string, value: string): Promise<UploadOutcome> {
  const file = imageFileOfValue(value);
  if (file === null) return { ok: false, notice: t('imagePicker.upload.notImage') };
  if (baseUrl.length === 0) return { ok: false, notice: t('imagePicker.upload.noConnection') };
  try {
    const { blob } = await comfyPort().queue.fetchOutputImage(baseUrl, file);
    const copy = new File([blob], file.filename, { type: blob.type });
    const saved = await comfyPort().inputImages.upload(baseUrl, copy);
    useImageFilesStore.of(baseUrl).getState().noteUpload(baseUrl, saved, Date.now());
    return { ok: true, value: saved, notice: t('imagePicker.temp.saved', { name: saved }) };
  } catch (error) {
    return { ok: false, notice: t('imagePicker.temp.saveFailed', { reason: reasonOf(error) }) };
  }
}

function renamedNotice(renamed: readonly string[]): string | null {
  return renamed.length === 0
    ? null
    : t('imagePicker.upload.renamed', { names: renamed.join(', ') });
}

export function useImageUpload(className: string | null): ImageUpload {
  const baseUrl = useComfyTarget();
  const reachable = useConnectionStore(selectReachable);
  const reloadOptions = useDefinitionsStore((state) => state.reloadOptions);
  const [uploading, setUploading] = useState(false);
  const [reloading, setReloading] = useState(false);

  const reloadClass = async (): Promise<void> => {
    if (className === null || baseUrl.length === 0) return;
    setReloading(true);
    try {
      await reloadOptions(baseUrl, className);
    } finally {
      setReloading(false);
    }
  };

  const upload = async (files: readonly File[]): Promise<UploadOutcome> => {
    const allImages = files.filter((file) => file.type.startsWith('image/'));
    const tooLarge = allImages.find((file) => isTooLarge(file, IMAGE_FILE_MAX_BYTES));
    const sizeNotice =
      tooLarge === undefined
        ? null
        : t('common.fileTooLarge', {
            name: tooLarge.name,
            size: String(wholeMegabytes(IMAGE_FILE_MAX_BYTES)),
          });
    const images = allImages.filter((file) => !isTooLarge(file, IMAGE_FILE_MAX_BYTES));
    if (images.length === 0) {
      return { ok: false, notice: sizeNotice ?? t('imagePicker.upload.notImage') };
    }
    if (baseUrl.length === 0) return { ok: false, notice: t('imagePicker.upload.noConnection') };

    setUploading(true);
    const renamed: string[] = [];
    let last: string | null = null;
    let failure: string | null = null;
    try {
      for (const file of images) {
        const value = await placeImage(baseUrl, file);
        if (!value.endsWith(`${file.name} [temp]`)) renamed.push(value);
        last = value;
      }
    } catch (error) {
      failure = t('imagePicker.upload.failed', { reason: reasonOf(error) });
    } finally {
      setUploading(false);
    }
    if (failure !== null) return { ok: false, notice: failure };
    if (last === null) return { ok: false, notice: t('imagePicker.upload.notImage') };

    const skipped = allImages.length < files.length ? t('imagePicker.upload.skipped') : sizeNotice;
    return { ok: true, value: last, notice: renamedNotice(renamed) ?? skipped };
  };

  const saveToInput = async (value: string): Promise<UploadOutcome> => {
    setUploading(true);
    try {
      const outcome = await copyToInput(baseUrl, value);
      if (outcome.ok) await reloadClass();
      return outcome;
    } finally {
      setUploading(false);
    }
  };

  return {
    uploading,
    reloading,
    baseUrl,
    srcOf: (value) => (reachable ? comfyPort().inputImages.src(baseUrl, value) : null),
    upload,
    saveToInput,
    reload: () => {
      void reloadClass();
    },
  };
}
