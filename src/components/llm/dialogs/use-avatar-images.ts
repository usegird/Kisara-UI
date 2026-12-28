import { useState } from 'react';

import type { Avatar } from '@/chat/types';
import type { CheckPlace } from '@/components/shared/use-checked-place';
import type { ImageItem } from '@/graph/image-options';
import { useConnectedImages, type ConnectedImages } from '@/hooks/comfy/use-connected-images';
import type { UploadOutcome } from '@/hooks/comfy/use-image-upload';
import { t } from '@/i18n';
import { blobUrl } from '@/lib/blob-url';
import {
  IMAGE_FILE_MAX_BYTES as AVATAR_MAX_BYTES,
  IMAGE_MAX_MEGAPIXELS,
  isTooLarge,
  wholeMegabytes,
} from '@/lib/file-size';
import { isImageFile } from '@/lib/image-attach';
import { avatarNameOf, useAvatarsStore } from '@/store/use-avatars-store';

const REMOTE_PREFIX = 'comfy:';

interface AvatarImages {
  readonly items: readonly ImageItem[];
  readonly srcOf: (value: string) => string | null;
  readonly onImageError: (item: ImageItem) => void;
  readonly busy: boolean;
  readonly upload: (files: readonly File[]) => Promise<UploadOutcome>;
  readonly checkPlace: CheckPlace;
  readonly refresh: ConnectedImages['refresh'];
}

export function useAvatarImages(active: boolean): AvatarImages {
  const avatars = useAvatarsStore((state) => state.avatars);
  const remote = useConnectedImages(active);
  const [running, setRunning] = useState(0);
  const track = <T>(work: Promise<T>): Promise<T> => {
    setRunning((count) => count + 1);
    return work.finally(() => setRunning((count) => count - 1));
  };

  const keep = async (value: string): Promise<UploadOutcome> => {
    const image = await remote.read(value);
    return image.ok ? addAvatars([image.file]) : image;
  };

  return {
    items: [...avatarItems(avatars), ...remote.items.map(remoteItem)],
    srcOf: (value) => {
      const file = remoteValueOf(value);
      if (file !== null) return remote.srcOf(file);
      const image = avatars[value]?.image;
      return image === undefined ? null : blobUrl(image);
    },
    onImageError: (item) => {
      const file = remoteValueOf(item.value);
      if (file !== null) remote.onImageError({ ...item, value: file });
    },
    busy: running > 0,
    upload: (files) => track(addAvatars(files)),
    checkPlace: (value) => {
      const file = remoteValueOf(value);
      return file === null ? null : track(keep(file));
    },
    refresh: remote.refresh,
  };
}

async function addAvatars(files: readonly File[]): Promise<UploadOutcome> {
  const images = files.filter(isImageFile);
  const tooLarge = images.find((file) => isTooLarge(file, AVATAR_MAX_BYTES));
  let sizeNotice =
    tooLarge === undefined
      ? null
      : t('common.fileTooLarge', {
          name: tooLarge.name,
          size: String(wholeMegabytes(AVATAR_MAX_BYTES)),
        });
  let last: string | null = null;
  for (const file of images.filter((image) => !isTooLarge(image, AVATAR_MAX_BYTES))) {
    const added = await useAvatarsStore.getState().add(file, avatarNameOf(file.name));
    last = added?.id ?? last;
    if (added !== null) continue;
    const megapixels = IMAGE_MAX_MEGAPIXELS;
    sizeNotice ??= t('common.imageTooManyPixels', { name: file.name, megapixels });
  }
  if (last === null) {
    return { ok: false, notice: sizeNotice ?? t('llm.avatarPicker.notImage') };
  }
  const skipped = images.length < files.length ? t('llm.avatarPicker.notImage') : sizeNotice;
  return { ok: true, value: last, notice: skipped };
}

function avatarItems(avatars: Readonly<Record<string, Avatar>>): ImageItem[] {
  return Object.values(avatars).map((avatar) => ({
    value: avatar.id,
    path: avatar.name,
    label: avatar.name,
    directory: t('llm.avatarPicker.browser'),
    modifiedAt: avatar.createdAt,
  }));
}

function remoteItem(item: ImageItem): ImageItem {
  return { ...item, value: `${REMOTE_PREFIX}${item.value}`, remote: true };
}

function remoteValueOf(value: string): string | null {
  return value.startsWith(REMOTE_PREFIX) ? value.slice(REMOTE_PREFIX.length) : null;
}
