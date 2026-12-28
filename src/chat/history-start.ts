import type { Chat } from '@/chat/types';

export function summarizedCount(chat: Chat): number {
  const summary = chat.summary;
  if (summary === undefined || summary.content.trim().length === 0) return 0;
  const upTo = summary.upTo;
  return chat.messages.slice(0, -1).findIndex((message) => message.id === upTo) + 1;
}

export function purgedCount(chat: Chat): number {
  const upTo = chat.purgedUpTo;
  if (upTo === undefined) return 0;
  return chat.messages.slice(0, -1).findIndex((message) => message.id === upTo) + 1;
}

export function historyStartOf(chat: Chat): number {
  return Math.max(summarizedCount(chat), purgedCount(chat));
}

export function droppableCount(chat: Chat): number {
  return Math.max(0, chat.messages.length - 1 - historyStartOf(chat) - 1);
}
