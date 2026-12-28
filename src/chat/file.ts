import { normalizeExpressionLabel } from '@/chat/avatar-expression';
import { parseCandidate, parseSummary } from '@/chat/candidate-parse';
import { parseCharacterFields } from '@/chat/card';
import { parseCommandNotes } from '@/chat/commands';
import { parseLorebooks } from '@/chat/dictionary';
import { parseForkedFrom } from '@/chat/fork-tree';
import { parseSharedDialogs } from '@/chat/outline';
import { compositionOf, parsePersona, parsePresetName } from '@/chat/prompt-parse';
import { pickGenerationParams } from '@/chat/request';
import { settleInterrupted } from '@/chat/stream-receive';
import type { Chat, ChatExpressionChoice, ChatMessage } from '@/chat/types';
import { clamp } from '@/lib/clamp';
import { finiteNumber, isRecord, isUnknownArray, stringOr } from '@/lib/guards';
import type { GenerationParams } from '@/port/llm-port';

function parseMessage(raw: unknown): ChatMessage | null {
  if (!isRecord(raw) || typeof raw.id !== 'string') return null;
  if (raw.role !== 'user' && raw.role !== 'assistant') return null;
  const candidates = isUnknownArray(raw.candidates)
    ? raw.candidates.flatMap((item) => parseCandidate(item) ?? [])
    : [];
  if (candidates.length === 0) return null;
  const selected = finiteNumber(raw.selected) ?? 0;
  return {
    id: raw.id,
    role: raw.role,
    candidates,
    selected: clamp(Math.trunc(selected), 0, candidates.length - 1),
    ...(raw.role === 'assistant' && raw.placed === true ? { placed: true as const } : {}),
  };
}

const NUMBER_PARAMS = [
  'temperature',
  'top_p',
  'top_k',
  'min_p',
  'repeat_penalty',
  'repetition_penalty',
  'max_tokens',
  'presence_penalty',
  'frequency_penalty',
  'seed',
] as const;

export function parseParams(raw: unknown): GenerationParams {
  if (!isRecord(raw)) return {};
  const numbers: Record<string, number> = {};
  for (const key of NUMBER_PARAMS) {
    const value = finiteNumber(raw[key]);
    if (value !== null) numbers[key] = value;
  }
  const stop = isUnknownArray(raw.stop)
    ? raw.stop.filter((item): item is string => typeof item === 'string')
    : null;
  return pickGenerationParams({ ...numbers, ...(stop === null ? {} : { stop }) });
}

export function parseChat(raw: unknown): Chat | null {
  if (!isRecord(raw)) return null;
  const messages = isUnknownArray(raw.messages)
    ? raw.messages.flatMap((item) => parseMessage(item) ?? [])
    : [];
  const chat: Chat = {
    name: stringOr(raw.name),
    prompt: compositionOf(raw),
    presetName: parsePresetName(raw.presetName),
    character: parseCharacterFields(raw.character),
    persona: parsePersona(raw.persona),
    messages,
    ...parseSummary(raw.summary),
    ...parsePurge(raw.purgedUpTo),
    ...parseCommandNotes(raw.commandNotes),
    ...(raw.choiceArea === 'open' || raw.choiceArea === 'folded'
      ? { choiceArea: raw.choiceArea }
      : {}),
    ...sharedDialogsField(raw.sharedDialogs),
    ...sharedIdsField(raw.sharedDictionaryIds),
    ...refsOf(raw),
    ...parseForkedFrom(raw.forkedFrom),
    createdAt: finiteNumber(raw.createdAt) ?? 0,
    updatedAt: finiteNumber(raw.updatedAt) ?? 0,
  };
  return settleInterrupted(chat);
}

export function parseIntactChat(raw: unknown): Chat | null {
  if (!isRecord(raw) || !isUnknownArray(raw.messages)) return null;
  const intact = raw.messages.every((item) => {
    const message = parseMessage(item);
    return (
      message !== null &&
      isRecord(item) &&
      isUnknownArray(item.candidates) &&
      message.candidates.length === item.candidates.length
    );
  });
  return intact ? parseChat(raw) : null;
}

export function refsOf(
  raw: Readonly<Record<string, unknown>> | null | undefined,
): Pick<Chat, 'lorebooks' | 'imageId' | 'expression'> {
  const imageId =
    typeof raw?.imageId === 'string' || raw?.imageId === null ? raw.imageId : undefined;
  const lorebooks = parseLorebooks(raw?.lorebooks);
  const expression = parseExpressionChoice(raw?.expression);
  return {
    ...(lorebooks === null ? {} : { lorebooks }),
    ...(imageId === undefined ? {} : { imageId }),
    ...(expression === null ? {} : { expression }),
  };
}

function parseExpressionChoice(raw: unknown): ChatExpressionChoice | null {
  if (!isRecord(raw) || typeof raw.label !== 'string') return null;
  const label = normalizeExpressionLabel(raw.label);
  if (label === null) return null;
  return { label, after: typeof raw.after === 'string' ? raw.after : null };
}

export function parsePurge(raw: unknown): { purgedUpTo: string } | Record<string, never> {
  return typeof raw === 'string' && raw.length > 0 ? { purgedUpTo: raw } : {};
}

function sharedDialogsField(raw: unknown): Pick<Chat, 'sharedDialogs'> {
  const dialogs = parseSharedDialogs(raw);
  return dialogs === undefined ? {} : { sharedDialogs: dialogs };
}

function sharedIdsField(raw: unknown): Pick<Chat, 'sharedDictionaryIds'> {
  if (!isUnknownArray(raw)) return {};
  const ids = [...new Set(raw.filter((item): item is string => typeof item === 'string'))];
  return ids.length > 0 ? { sharedDictionaryIds: ids } : {};
}
