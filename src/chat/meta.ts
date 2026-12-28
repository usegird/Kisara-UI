import { chatNameFrom, selectedCandidate } from '@/chat/edit';
import { forkRows, parseForkedFrom, type ForkRow } from '@/chat/fork-tree';
import type { Chat, ChatMeta } from '@/chat/types';
import { finiteNumber, isRecord, stringOr } from '@/lib/guards';
import { groupByPeriod, type ListPeriod } from '@/lib/list-period';

const HEAD_LENGTH = 40;

export function chatHead(chat: Chat, length = HEAD_LENGTH): string {
  const first = chat.messages.find((message) => message.role === 'user');
  const text = first === undefined ? '' : (selectedCandidate(first)?.content ?? '');
  const line = text.split('\n').find((item) => item.trim().length > 0) ?? '';
  return line.trim().replace(/\s+/g, ' ').slice(0, length);
}

export function headName(head: string): string {
  return chatNameFrom(head);
}

export function byteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

export function chatMeta(id: string, chat: Chat, size: number): ChatMeta {
  return {
    id,
    name: chat.name,
    head: chatHead(chat),
    size,
    createdAt: chat.createdAt,
    updatedAt: chat.updatedAt,
    ...(chat.forkedFrom === undefined ? {} : { forkedFrom: chat.forkedFrom }),
  };
}

export function parseChatMeta(raw: unknown): ChatMeta | null {
  if (!isRecord(raw) || typeof raw.id !== 'string' || raw.id.length === 0) return null;
  return {
    id: raw.id,
    name: stringOr(raw.name),
    head: stringOr(raw.head),
    size: finiteNumber(raw.size) ?? 0,
    createdAt: finiteNumber(raw.createdAt) ?? 0,
    updatedAt: finiteNumber(raw.updatedAt) ?? 0,
    ...parseForkedFrom(raw.forkedFrom),
  };
}

export type ChatPeriod = ListPeriod;

interface ChatGroup<T> {
  readonly period: ChatPeriod | null;
  readonly items: readonly ForkRow<T>[];
}

export function arrangeChats<T extends ChatMeta>(
  metas: readonly T[],
  sort: 'recent' | 'size',
  now: number,
): ChatGroup<T>[] {
  if (sort === 'size') {
    const sorted = [...metas].sort((a, b) => b.size - a.size);
    const items = sorted.map((item) => ({ item, depth: 0 as const, latest: item.updatedAt }));
    return [{ period: null, items }];
  }
  return groupByPeriod(forkRows(metas), (row) => row.latest, now);
}
