import { selectedCandidate } from '@/chat/edit';
import type { LoreEntry } from '@/chat/lore';
import { applyMacros, type PromptSources } from '@/chat/macros';
import { entryTitle } from '@/chat/outline';
import type { DictionaryFields, EditChange } from '@/chat/prompt-edit';
import { MEMORY_BOOK } from '@/chat/reserved-book';
import { fitRangeStart, transcript, type SummaryFit, type SummaryRange } from '@/chat/summary';
import { estimateMessages } from '@/chat/tokens';
import type { Chat } from '@/chat/types';
import { isRecord, isUnknownArray, parseJsonOrNull } from '@/lib/guards';
import type { ChatRequestMessage } from '@/port/llm-port';

export const REMEMBER_MESSAGES = 10;
export const REMEMBER_ENTRIES = 50;
const TITLE_LENGTH = 30;

const REQUEST_PATTERNS: readonly RegExp[] = [
  /(?:覚|憶|おぼ)えて(?!る|い[るたなま]|ます|な[いか]|た|ませ|くれ[てた]|[?？])/u,
  /(?:覚|憶|おぼ)えと(?:いて|け|こう)/u,
  /(?:記憶|暗記|メモ)(?:を)?(?:し(?:て(?!い[るたなま]|る|ます|た)|とい|と[けこ])|せよ|しろ)/u,
  /忘れない(?:で|よう)/u,
  /(?<!\b(?:do|did|can|could|if|to|you|i|we|not)\s)\bremember\s+(?:that|this|my|me|the|it|i)\b/iu,
  /\b(?:please|can you|could you)\s+(?:remember|memori[sz]e)\b/iu,
  /\bmemori[sz]e\s+(?:that|this|my|it)\b/iu,
  /\b(?:don['’]t|do not|never) forget\b/iu,
  /(?:请|帮我|要|你)?(?:记住|记下来|记一下)(?!了吗|吗)/u,
  /(?:别|不要)忘(?:了|记)/u,
];

export function asksToRemember(text: string): boolean {
  return REQUEST_PATTERNS.some((pattern) => pattern.test(text));
}

const INSTRUCTION = [
  'You maintain a list of things the user asked to be remembered.',
  'Output only the changes to the list.',
  '',
  '- One fact per entry. Record only what the user stated; never add guesses or anything only',
  '  the assistant said.',
  '- If it changes or continues an existing entry, output "update" with its number, title,',
  '  keywords and the whole new text. Do not add a second entry for it.',
  '- "comment" is a one-line title. "keywords" are several words that would appear when it',
  '  matters, incl. paraphrases.',
  '- Leave out the subject when it is the user, and name anyone else.',
  '- Write relative dates as absolute dates only when you can work them out from today.',
  '- Write in the language of the conversation.',
  '',
  'Answer with JSON only:',
  '{"operations":[{"action":"add","comment":"","keywords":["",""],"content":""},' +
    '{"action":"update","entry":1,"comment":"","keywords":["",""],"content":""}]}',
  'If there is nothing to remember, answer {"operations":[]}.',
].join('\n');

const SCOPE_ASKED = [
  "The user's last message may ask you to remember something. Record only what that request",
  'covers. Use earlier messages only to find what it refers to, and ignore every other fact in',
  'them, even lasting ones. If the last message does not ask to remember anything, change',
  'nothing.',
].join('\n');
const SCOPE_RECENT =
  'The user asked to remember this conversation. Record the lasting facts, preferences, plans ' +
  'and instructions the user stated in it.';
const SCOPE_TEXT =
  'The user asked to remember the text in <remember>. Record only that. Use the conversation ' +
  'only to understand what it refers to.';

export function lastMessageAsksToRemember(chat: Chat): boolean {
  const asked = chat.messages.findLast((message) => message.role === 'user');
  return asksToRemember(asked === undefined ? '' : (selectedCandidate(asked)?.content ?? ''));
}

export type RememberRequest =
  { readonly kind: 'message' } | { readonly kind: 'command'; readonly text: string };

export function rememberRange(chat: Chat): SummaryRange {
  const to = chat.messages.length;
  const purged = chat.messages.findIndex((message) => message.id === chat.purgedUpTo) + 1;
  return { from: Math.max(purged, to - REMEMBER_MESSAGES), to };
}

export function rememberMessages(
  input: {
    readonly chat: Chat;
    readonly entries: readonly LoreEntry[];
    readonly sources: PromptSources;
    readonly request: RememberRequest;
    readonly today: string;
  },
  { limit, ratio }: SummaryFit,
): ChatRequestMessage[] {
  const { chat, entries, sources, request, today } = input;
  const list = memoryListText(entries);
  const build = (range: SummaryRange): ChatRequestMessage[] => [
    { role: 'system', content: `${INSTRUCTION}\n\n${scopeOf(request)}` },
    {
      role: 'user',
      content: [
        `Today is ${today}. The user is "${applyMacros(sources.userName, sources)}".`,
        `<list>\n${list}\n</list>`,
        `<conversation>\n${transcript(chat, sources, range)}\n</conversation>`,
        ...(request.kind === 'command' && request.text.length > 0
          ? [`<remember>\n${request.text}\n</remember>`]
          : []),
      ].join('\n\n'),
    },
  ];
  const range = rememberRange(chat);
  if (limit === null) return build(range);
  const fits = (from: number): boolean =>
    estimateMessages(build({ from, to: range.to })) * ratio <= limit;
  return build(fitRangeStart(range, fits));
}

export function parseRemembered(text: string, entries: readonly LoreEntry[]): EditChange[] | null {
  const body = text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1);
  const value = parseJsonOrNull(body);
  if (!isRecord(value) || !isUnknownArray(value.operations)) return null;
  return value.operations.flatMap((raw) => changeOf(raw, entries) ?? []);
}

function scopeOf(request: RememberRequest): string {
  if (request.kind === 'message') return SCOPE_ASKED;
  return request.text.length > 0 ? SCOPE_TEXT : SCOPE_RECENT;
}

function memoryListText(entries: readonly LoreEntry[]): string {
  const skipped = Math.max(0, entries.length - REMEMBER_ENTRIES);
  const lines = entries
    .slice(skipped)
    .map((entry, at) => `${String(skipped + at + 1)}. ${entryTitle(entry)}: ${entry.content}`);
  return lines.length > 0 ? lines.join('\n') : '(none)';
}

function changeOf(raw: unknown, entries: readonly LoreEntry[]): EditChange | null {
  if (!isRecord(raw) || (raw.action !== 'add' && raw.action !== 'update')) return null;
  const fields = writtenFieldsOf(raw);
  const base = { target: 'dictionary', scope: 'global', dictionary: MEMORY_BOOK } as const;
  const number = raw.action === 'update' ? Number(raw.entry) : 0;
  const entry = entries[number - 1];
  if (entry !== undefined) {
    if (fields.content === undefined || fields.content === entry.content.trim()) return null;
    return { ...base, action: 'update', entry: number, current: entryTitle(entry), ...fields };
  }
  if (fields.content === undefined) return null;
  const comment = fields.comment ?? headOf(fields.content);
  const keys = fields.keys ?? [comment];
  return {
    ...base,
    action: 'add',
    entry: null,
    current: '',
    content: fields.content,
    comment,
    keys,
  };
}

function writtenFieldsOf(raw: Record<string, unknown>): DictionaryFields {
  const keys = keywordsOf(raw.keywords);
  const comment = trimmedOf(raw.comment);
  const content = trimmedOf(raw.content);
  return {
    ...(keys.length === 0 ? {} : { keys }),
    ...(comment.length === 0 ? {} : { comment }),
    ...(content.length === 0 ? {} : { content }),
  };
}

function keywordsOf(raw: unknown): string[] {
  const list = typeof raw === 'string' ? raw.split(/[,、，]/u) : isUnknownArray(raw) ? raw : [];
  return [...new Set(list.map(trimmedOf))].filter((key) => key.length > 0);
}

function trimmedOf(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function headOf(content: string): string {
  return Array.from(content.split('\n', 1)[0] ?? '')
    .slice(0, TITLE_LENGTH)
    .join('');
}
