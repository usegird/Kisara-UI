import { useState } from 'react';

import { useComfyTarget } from '@/hooks/comfy/use-comfy-target';
import { t } from '@/i18n';
import {
  IMAGE_FILE_MAX_BYTES,
  IMAGE_MAX_MEGAPIXELS,
  isTooLarge,
  wholeMegabytes,
} from '@/lib/file-size';
import type { OutputFileRef } from '@/port/files';
import { formatComfyFailure } from '@/queue/comfy-failure-text';
import { startChatWithAvatar } from '@/store/chat/avatar-chat';
import { confirmOnServer } from '@/store/kit/image-files-probe';
import { comfyPort } from '@/store/ports/comfy-port';

export function useChatFromImage(): {
  readonly start: (file: OutputFileRef) => Promise<string | null>;
  readonly starting: boolean;
} {
  const baseUrl = useComfyTarget();
  const [starting, setStarting] = useState(false);

  const start = async (file: OutputFileRef): Promise<string | null> => {
    if (baseUrl.length === 0) return t('imagePicker.upload.noConnection');
    setStarting(true);
    try {
      if (!(await confirmOnServer(baseUrl, file))) return t('queue.viewer.gone.failed');
      const { blob } = await comfyPort().queue.fetchOutputImage(baseUrl, file);
      if (isTooLarge(blob, IMAGE_FILE_MAX_BYTES)) {
        const size = String(wholeMegabytes(IMAGE_FILE_MAX_BYTES));
        return t('common.fileTooLarge', { name: file.filename, size });
      }
      const image = new File([blob], file.filename, { type: blob.type });
      if (await startChatWithAvatar(image)) return null;
      const megapixels = IMAGE_MAX_MEGAPIXELS;
      return t('common.imageTooManyPixels', { name: file.filename, megapixels });
    } catch (error) {
      return formatComfyFailure(error);
    } finally {
      setStarting(false);
    }
  };

  return { start, starting };
}
