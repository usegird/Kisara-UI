import { MEGABYTE } from '@/lib/file-size';
import { readFileBytes, readFileText } from '@/lib/read-file';

export const TEXT_FILE_MAX_MEGABYTES = 20;

export const TEXT_FILE_MAX_CHARS = 500_000;

const MARK_HIGH = 0xfe;
const MARK_LOW = 0xff;
const MARKED_ENCODINGS = [
  { mark: [MARK_LOW, MARK_HIGH], encoding: 'utf-16le' },
  { mark: [MARK_HIGH, MARK_LOW], encoding: 'utf-16be' },
] as const;

const TRIED_ENCODINGS = ['utf-8', 'shift_jis'] as const;

const NULL_CHAR = '\u0000';

const PDF_MARK = '%PDF-';

export type AttachedText =
  | { readonly kind: 'text'; readonly text: string }
  | { readonly kind: 'too-large' }
  | { readonly kind: 'unreadable' };

export async function isPdfFile(file: Blob): Promise<boolean> {
  const head = file.slice(0, PDF_MARK.length);
  const text = await readFileText(head, PDF_MARK.length).catch(() => null);
  return text === PDF_MARK;
}

export async function readAttachedText(file: File): Promise<AttachedText> {
  const buffer = await readFileBytes(file, TEXT_FILE_MAX_MEGABYTES * MEGABYTE).catch(
    () => undefined,
  );
  if (buffer === null) return { kind: 'too-large' };
  const text = buffer === undefined ? null : decodeText(new Uint8Array(buffer));
  if (text === null || text.trim().length === 0) return { kind: 'unreadable' };
  return text.length > TEXT_FILE_MAX_CHARS ? { kind: 'too-large' } : { kind: 'text', text };
}

export function decodeText(bytes: Uint8Array): string | null {
  const marked = MARKED_ENCODINGS.find(({ mark }) => mark.every((byte, at) => bytes[at] === byte));
  const encodings = marked === undefined ? TRIED_ENCODINGS : [marked.encoding];
  for (const encoding of encodings) {
    const text = tryDecode(bytes, encoding);
    if (text !== null && !text.includes(NULL_CHAR)) return text.replace(/\r\n?/g, '\n');
  }
  return null;
}

function tryDecode(bytes: Uint8Array, encoding: string): string | null {
  try {
    return new TextDecoder(encoding, { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}
