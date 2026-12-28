import type { ImageCatalog, ImageFileRecord } from '@/graph/image-catalog';
import { imageFileValue } from '@/graph/image-options';
import { hostKeyOf } from '@/lib/remote-host';
import type { ImageProbe, OutputFileRef } from '@/port/files';
import { noteGone as noteTempGone } from '@/store/kit/gone-temps';
import { comfyPort } from '@/store/ports/comfy-port';
import { isGoneInList, useImageFilesStore } from '@/store/use-image-files-store';

const DATE_PROBE_CONCURRENCY = 4;

const probed = new Set<string>();

type Entry = readonly [string, ImageFileRecord];

export async function probeInputDates(baseUrl: string, catalog: ImageCatalog): Promise<void> {
  const host = hostKeyOf(baseUrl);
  const queue: Entry[] = [...catalog].filter(
    ([key, record]) =>
      record.type === 'input' &&
      record.modifiedAt === null &&
      record.goneAt === undefined &&
      !probed.has(`${host}|${key}`),
  );
  for (const [key] of queue) probed.add(`${host}|${key}`);
  const worker = async (): Promise<void> => {
    for (let entry = queue.shift(); entry !== undefined; entry = queue.shift()) {
      const [key, record] = entry;
      const result = await probe(baseUrl, record);
      if (result.kind === 'gone') markGone(baseUrl, record);
      else if (result.kind === 'present') {
        useImageFilesStore.of(baseUrl).getState().noteModified(baseUrl, key, result.modifiedAt);
      }
    }
  };
  await Promise.all(Array.from({ length: DATE_PROBE_CONCURRENCY }, worker));
}

export async function verifyImage(baseUrl: string, record: ImageFileRecord): Promise<void> {
  if ((await probe(baseUrl, record)).kind === 'gone') markGone(baseUrl, record);
}

export async function confirmOnServer(baseUrl: string, file: OutputFileRef): Promise<boolean> {
  if (isGoneInList(baseUrl, file, undefined)) return false;
  const result = await comfyPort()
    .inputImages.probe(baseUrl, imageFileValue(file))
    .catch((): ImageProbe => ({ kind: 'unknown' }));
  if (result.kind !== 'gone') return true;
  useImageFilesStore.of(baseUrl).getState().noteGone(baseUrl, file);
  return false;
}

export function forgetImageProbes(): void {
  probed.clear();
}

function probe(baseUrl: string, record: ImageFileRecord): Promise<ImageProbe> {
  return comfyPort()
    .inputImages.probe(baseUrl, imageFileValue(record))
    .catch((): ImageProbe => ({ kind: 'unknown' }));
}

function markGone(baseUrl: string, record: ImageFileRecord): void {
  useImageFilesStore.of(baseUrl).getState().noteGone(baseUrl, record);
  noteTempGone(baseUrl, record.type, record.modifiedAt ?? undefined);
}
