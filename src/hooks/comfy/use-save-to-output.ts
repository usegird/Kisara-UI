import { useState } from 'react';

import { outputSaveName } from '@/graph/output-save-name';
import { t } from '@/i18n';
import type { OutputFileRef } from '@/port/files';
import { formatComfyFailure } from '@/queue/comfy-failure-text';
import { confirmOnServer } from '@/store/kit/image-files-probe';
import { comfyPort } from '@/store/ports/comfy-port';
import { useComfyTarget } from '@/hooks/comfy/use-comfy-target';
import { selectCatalog, useImageFilesStore } from '@/store/use-image-files-store';
import { useRunHistoryStore } from '@/store/use-run-history-store';
import { useSettingsStore } from '@/store/use-settings-store';
import { activeSession, useTabsStore } from '@/store/use-tabs-store';

type SaveOutcome =
  { readonly ok: true; readonly value: string } | { readonly ok: false; readonly message: string };

export function useSaveToOutput(): {
  readonly save: (file: OutputFileRef) => Promise<SaveOutcome>;
  readonly saving: boolean;
} {
  const baseUrl = useComfyTarget();
  const [saving, setSaving] = useState(false);

  const save = async (file: OutputFileRef): Promise<SaveOutcome> => {
    if (baseUrl.length === 0) return { ok: false, message: t('imagePicker.upload.noConnection') };
    setSaving(true);
    try {
      if (!(await confirmOnServer(baseUrl, file))) {
        return { ok: false, message: t('queue.viewer.gone.failed') };
      }
      const { blob } = await comfyPort().queue.fetchOutputImage(baseUrl, file);
      const images = useImageFilesStore.of(baseUrl);
      const known = [...selectCatalog(images.getState(), baseUrl).values()].filter(
        (record) => record.type === 'output',
      );
      const format = useSettingsStore.getState().outputSaveFormat;
      const sessionId = activeSession(useTabsStore.getState());
      const session =
        sessionId === null
          ? ''
          : (useRunHistoryStore.of(baseUrl).getState().sessionNames.get(sessionId) ?? '');
      const target = outputSaveName(format, file.filename, { now: new Date(), session }, known);
      const copy = new File([blob], target.filename, { type: blob.type });
      const value = await comfyPort().inputImages.uploadOutput(baseUrl, copy, target.subfolder);
      images.getState().noteUpload(baseUrl, value, Date.now());
      return { ok: true, value };
    } catch (error) {
      return { ok: false, message: formatComfyFailure(error) };
    } finally {
      setSaving(false);
    }
  };

  return { save, saving };
}
