import { isTooLarge } from '@/lib/file-size';

export async function readFileBytes(file: Blob, maxBytes: number): Promise<ArrayBuffer | null> {
  return isTooLarge(file, maxBytes) ? null : file.arrayBuffer();
}

export async function readFileText(file: Blob, maxBytes: number): Promise<string | null> {
  return isTooLarge(file, maxBytes) ? null : file.text();
}
