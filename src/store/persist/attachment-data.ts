import { attachmentDataOf, withAttachmentData, type AttachmentData } from '@/chat/attachments';
import type { Chat } from '@/chat/types';
import { isUnknownArray } from '@/lib/guards';

const KEY_PREFIX = 'kisaraui.attachments:';

const MAX_STORED_CHARS = 4_000_000;

const memory = new Map<string, AttachmentData>();

export function saveAttachmentData(chatId: string, chat: Chat): void {
  const data = attachmentDataOf(chat.messages);
  if (isSame(memory.get(chatId), data)) return;
  if (data.size === 0) {
    removeAttachmentData(chatId);
    return;
  }
  memory.set(chatId, data);
  writeStored(chatId, data);
}

export function fillAttachmentData(chatId: string, chat: Chat): Chat {
  const data = memory.get(chatId) ?? readStored(chatId);
  if (data.size === 0) return chat;
  memory.set(chatId, data);
  return { ...chat, messages: withAttachmentData(chat.messages, data) };
}

export function removeAttachmentData(chatId: string): void {
  memory.delete(chatId);
  sessionArea()?.removeItem(KEY_PREFIX + chatId);
}

export function forgetAttachmentMemory(): void {
  memory.clear();
}

function isSame(known: AttachmentData | undefined, next: AttachmentData): boolean {
  if (known === undefined || known.size !== next.size) return false;
  return [...next].every(([key, value]) => known.get(key) === value);
}

function sessionArea(): Storage | null {
  try {
    return typeof globalThis.sessionStorage === 'undefined' ? null : globalThis.sessionStorage;
  } catch {
    return null;
  }
}

function writeStored(chatId: string, data: AttachmentData): void {
  const storage = sessionArea();
  if (storage === null) return;
  const own = KEY_PREFIX + chatId;
  let room = MAX_STORED_CHARS - storedChars(storage, own);
  const kept: [string, string][] = [];
  for (const entry of [...data].reverse()) {
    room -= entry[1].length;
    if (room < 0) break;
    kept.unshift(entry);
  }
  try {
    storage.removeItem(own);
    if (kept.length > 0) storage.setItem(own, JSON.stringify(kept));
  } catch {
  }
}

function storedChars(storage: Storage, except: string): number {
  let chars = 0;
  for (let index = 0; index < storage.length; index += 1) {
    const key = storage.key(index);
    if (key === null || key === except || !key.startsWith(KEY_PREFIX)) continue;
    chars += storage.getItem(key)?.length ?? 0;
  }
  return chars;
}

function readStored(chatId: string): AttachmentData {
  const found = new Map<string, string>();
  try {
    const raw: unknown = JSON.parse(sessionArea()?.getItem(KEY_PREFIX + chatId) ?? '[]');
    for (const entry of isUnknownArray(raw) ? raw : []) {
      if (!isUnknownArray(entry)) continue;
      const [key, data] = entry;
      if (typeof key === 'string' && typeof data === 'string') found.set(key, data);
    }
  } catch {
  }
  return found;
}
