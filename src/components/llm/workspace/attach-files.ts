import { MAX_ATTACHMENTS, type AttachError } from '@/chat/attachment-fit';
import type { Attachment } from '@/chat/types';
import { readAttachedImage } from '@/lib/image-attach';
import { isPdfFile, readAttachedText } from '@/lib/text-attach';
import { exceedsLimitAlone } from '@/store/chat/draft-fit';
import { useAttachmentSummaryStore } from '@/store/use-attachment-summary-store';
import { useChatStore } from '@/store/use-chat-store';

type ReadFile =
  | { readonly ok: true; readonly item: Attachment }
  | { readonly ok: false; readonly error: AttachError };

export async function attachFiles(chatId: string, files: readonly File[]): Promise<void> {
  const tried = files.slice(0, roomFor(chatId));
  const accepted: Attachment[] = [];
  const errors = new Map<string, AttachError>();
  for (const file of tried) {
    const result = await readFile(file);
    const { name } = file;
    if (!result.ok) {
      errors.set(name, result.error);
    } else if (exceedsLimitAlone(result.item)) {
      errors.set(name, { name, reason: 'over-limit' });
    } else {
      accepted.push(result.item);
    }
  }
  useAttachmentSummaryStore.getState().clearFailure(chatId);
  const added = accepted.slice(0, roomFor(chatId));
  const over = files.length - tried.length + accepted.length - added.length;
  const store = useChatStore.getState();
  store.setAttachErrors(chatId, [
    ...errors.values(),
    ...(over > 0 ? [{ reason: 'too-many', count: over } as const] : []),
  ]);
  store.addDraftAttachments(chatId, added);
}

function roomFor(chatId: string): number {
  const current = useChatStore.getState().draftAttachments[chatId] ?? [];
  return Math.max(0, MAX_ATTACHMENTS - current.length);
}

async function readFile(file: File): Promise<ReadFile> {
  const { name } = file;
  if (await isPdfFile(file)) return { ok: false, error: { name, reason: 'unreadable' } };
  const image = await readAttachedImage(file);
  if (image?.kind === 'image') return { ok: true, item: { kind: 'image', name, data: image.url } };
  if (image !== null) return { ok: false, error: { name, reason: image.kind } };
  const result = await readAttachedText(file);
  return result.kind === 'text'
    ? { ok: true, item: { kind: 'text', name, data: result.text } }
    : { ok: false, error: { name, reason: result.kind } };
}
