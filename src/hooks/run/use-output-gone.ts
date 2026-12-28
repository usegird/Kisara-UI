import { useState } from 'react';

import type { OutputFileRef } from '@/port/files';
import { isOutputGone, useOutputImagesStore } from '@/store/use-output-images-store';

interface OutputGone {
  readonly gone: boolean;
  readonly onGone: () => void;
}

export function useOutputGone(
  baseUrl: string,
  file: OutputFileRef,
  until: number | undefined,
): OutputGone {
  const known = useOutputImagesStore((state) => isOutputGone(state.images, baseUrl, file, until));
  const [failed, setFailed] = useState(false);
  return { gone: known || failed, onGone: () => setFailed(true) };
}

interface PlacedOutput {
  readonly file: OutputFileRef;
  readonly until?: number | undefined;
}

export function useAllGone(images: readonly PlacedOutput[], baseUrl: string): boolean {
  return useOutputImagesStore((state) =>
    images.every(({ file, until }) => isOutputGone(state.images, baseUrl, file, until)),
  );
}
