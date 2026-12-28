import type { CommandNote } from '@/chat/command-note';
import type { Chat } from '@/chat/types';
import { finiteNumber, isRecord, isUnknownArray } from '@/lib/guards';

export type ChatCommand = 'compact' | 'remember' | 'purge' | 'clear';

export const CHAT_COMMANDS: readonly ChatCommand[] = ['compact', 'remember', 'purge', 'clear'];

export const PANE_COMMANDS: readonly ChatCommand[] = ['clear'];

const WITH_ARGUMENT: readonly ChatCommand[] = ['compact', 'remember', 'purge'];

export interface ParsedCommand {
  readonly command: ChatCommand;
  readonly argument: string;
}

export function parseChatCommand(text: string): ParsedCommand | null {
  const trimmed = text.trim();
  const token = trimmed.split(/\s/u, 1)[0] ?? '';
  const head = commandHeadOf(token);
  const command = CHAT_COMMANDS.find((item) => item === head);
  if (command === undefined) return null;
  const argument = trimmed.slice(token.length).trim();
  if (argument.length > 0 && !WITH_ARGUMENT.includes(command)) return null;
  return { command, argument };
}

export function unknownCommandOf(
  text: string,
  commands: readonly ChatCommand[] = CHAT_COMMANDS,
): string | null {
  const token = text.trim().split(/\s/u, 1)[0] ?? '';
  const head = commandHeadOf(token);
  if (head === null || !COMMAND_LIKE.test(head)) return null;
  return commands.some((command) => command === head) ? null : head;
}

const COMMAND_LIKE = /^[\p{L}\p{N}_-]*$/u;

export function commandPrefixOf(draft: string): string | null {
  return /^\S*$/u.test(draft) ? commandHeadOf(draft) : null;
}

function commandHeadOf(token: string): string | null {
  const normalized = token.normalize('NFKC').toLowerCase();
  return normalized.startsWith('/') ? normalized.slice(1) : null;
}

const TAKES_TEXT: readonly ChatCommand[] = ['compact', 'remember'];

export function commandCandidates(
  draft: string,
  commands: readonly ChatCommand[] = CHAT_COMMANDS,
): ChatCommand[] {
  const prefix = commandPrefixOf(draft);
  if (prefix === null) return [];
  return commands.filter((command) => command.startsWith(prefix));
}

export function tabCompletionOf(
  draft: string,
  proposal: string | null,
  commands: readonly ChatCommand[] = CHAT_COMMANDS,
): string | null {
  const candidate = commandCandidates(draft, commands)[0];
  if (candidate !== undefined) return completedCommand(candidate);
  return draft.length === 0 ? proposal : null;
}

export function purgeThenSend(message: string): string {
  return `/purge\n${message}`;
}

export function completedCommand(command: ChatCommand): string {
  return TAKES_TEXT.includes(command) ? `/${command} ` : `/${command}`;
}

export function purgeChat(chat: Chat): Chat | null {
  const last = chat.messages.at(-1);
  return last === undefined ? null : { ...chat, purgedUpTo: last.id, summary: undefined };
}

export function unpurgeChat(chat: Chat): Chat | null {
  if (chat.purgedUpTo === undefined) return null;
  const { purgedUpTo, ...rest } = chat;
  void purgedUpTo;
  return rest;
}

export function withCommandNote(chat: Chat, note: CommandNote): Chat {
  return { ...chat, commandNotes: [...(chat.commandNotes ?? []), note] };
}

export function parseCommandNotes(
  raw: unknown,
): { commandNotes: CommandNote[] } | Record<string, never> {
  if (!isUnknownArray(raw)) return {};
  const notes = raw.flatMap((item) => parseCommandNote(item) ?? []);
  return notes.length === 0 ? {} : { commandNotes: notes };
}

function parseCommandNote(raw: unknown): CommandNote | null {
  if (!isRecord(raw)) return null;
  const afterId = typeof raw.afterId === 'string' ? raw.afterId : null;
  if (raw.kind === 'cleared') return { kind: 'cleared', afterId: null };
  if (raw.kind === 'nothing-to-compact') return { kind: 'nothing-to-compact', afterId };
  if (raw.kind === 'nothing-to-remember') return { kind: 'nothing-to-remember', afterId };
  if (raw.kind === 'remembered') return parseRememberedNote(raw, afterId);
  if (raw.kind !== 'compacted') return null;
  const from = finiteNumber(raw.from);
  const to = finiteNumber(raw.to);
  return from === null || to === null ? null : { kind: 'compacted', afterId, from, to };
}

function parseRememberedNote(
  raw: Record<string, unknown>,
  afterId: string | null,
): CommandNote | null {
  if (typeof raw.id !== 'string' || !isUnknownArray(raw.titles)) return null;
  const titles = raw.titles.filter((title) => typeof title === 'string');
  return { kind: 'remembered', afterId, id: raw.id, titles };
}
