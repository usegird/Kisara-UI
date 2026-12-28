import { ROLL_DICE_TOOL } from '@/chat/dice-tool';
import type {
  DictionaryFields,
  DictionaryScope,
  EditChange,
  EditProposal,
} from '@/chat/prompt-edit';
import { CHARACTER_FIELDS, SENT_FIELD } from '@/chat/prompt-edit-fields';
import { MEMORY_BOOK } from '@/chat/reserved-book';
import { isRecord, isUnknownArray, parseJsonOrNull, stringOr } from '@/lib/guards';

export const UPDATE_PROMPT_TOOL = 'update_prompt';
export const WRITE_DICTIONARY_TOOL = 'write_dictionary';
export const READ_DICTIONARY_TOOL = 'read_dictionary';
export const START_CHAT_TOOL = 'start_chat';

const PROMPT_TARGETS = 'message, newMessage, removeMessage, prefill, card';

export function isEditToolName(name: string): boolean {
  return (
    name === UPDATE_PROMPT_TOOL ||
    name === WRITE_DICTIONARY_TOOL ||
    name === READ_DICTIONARY_TOOL ||
    name === START_CHAT_TOOL ||
    name === ROLL_DICE_TOOL
  );
}

export interface DictionaryRead {
  readonly scope: DictionaryScope;
  readonly dictionary: string;
  readonly entries: readonly number[];
}

type DictionaryChange = Extract<EditChange, { target: 'dictionary' }>;

type Parsed = EditChange | { readonly problem: string };

export function parseEditProposal(name: string | null, raw: string): EditProposal | null {
  const read = readProposal(name, raw);
  if (read === null) return null;
  const changes = read.parsed.filter((item): item is EditChange => !('problem' in item));
  return changes.length === 0 ? null : { title: read.title, changes };
}

export function editProposalProblems(name: string | null, raw: string): string[] {
  const read = readProposal(name, raw);
  if (read === null) return ['The arguments are not a JSON object.'];
  const problems = read.parsed.flatMap((item) => ('problem' in item ? [item.problem] : []));
  return read.parsed.length === 0 ? [read.empty, ...problems] : problems;
}

export function parseDictionaryRead(raw: string): DictionaryRead | null {
  const value = parseJsonOrNull(raw);
  if (!isRecord(value)) return null;
  const dictionary = stringOr(value.dictionary).trim();
  if (dictionary.length === 0) return null;
  return {
    scope: scopeOf(value, dictionary),
    dictionary,
    entries: isUnknownArray(value.entries) ? value.entries.filter(isEntryNumber) : [],
  };
}

function scopeOf(value: Record<string, unknown>, dictionary: string): DictionaryScope {
  return value.scope === 'global' || dictionary === MEMORY_BOOK ? 'global' : 'chat';
}

function isEntryNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

export function parseStartChat(raw: string): string | null {
  const value = parseJsonOrNull(raw);
  if (!isRecord(value)) return null;
  const message = stringOr(value.message).trim();
  return message.length > 0 ? message : null;
}

function readProposal(
  name: string | null,
  raw: string,
): { readonly title: string; readonly parsed: Parsed[]; readonly empty: string } | null {
  const call = unwrapCall(raw);
  const value = parseJsonOrNull(call.body);
  if (!isRecord(value)) return null;
  const tool = name ?? call.name;
  const writes =
    tool === WRITE_DICTIONARY_TOOL ||
    (tool !== UPDATE_PROMPT_TOOL && isUnknownArray(value.operations));
  return writes
    ? { title: stringOr(value.title), parsed: operationsOf(value), empty: NO_OPERATIONS }
    : { title: stringOr(value.title), parsed: promptChangesOf(value), empty: NO_CHANGES };
}

const NO_CHANGES = '"changes" must be a non-empty array.';
const NO_OPERATIONS = '"operations" must be a non-empty array.';

function unwrapCall(raw: string): { readonly name: string | null; readonly body: string } {
  const call = /^\s*([A-Za-z_][\w]*)\s*\(([\s\S]*)\)\s*;?\s*$/u.exec(raw);
  return call === null ? { name: null, body: raw } : { name: call[1] ?? null, body: call[2] ?? '' };
}

function promptChangesOf(value: Record<string, unknown>): Parsed[] {
  if (!isUnknownArray(value.changes)) return [];
  return value.changes.map((raw, at) => withPlace(parsePromptChange(raw), 'changes', at, raw));
}

function withPlace(parsed: Parsed, list: string, at: number, raw: unknown): Parsed {
  if (!('problem' in parsed)) return parsed;
  const kind = isRecord(raw) ? (raw.target ?? raw.action) : undefined;
  const label = typeof kind === 'string' ? ` (${kind})` : '';
  return { problem: `${list}[${String(at)}]${label}: ${parsed.problem}` };
}

function parsePromptChange(raw: unknown): Parsed {
  if (!isRecord(raw)) return { problem: 'must be an object.' };
  switch (raw.target) {
    case 'message':
      return parseMessageChange(raw);
    case 'removeMessage': {
      const locator = locatorOf(raw);
      return 'problem' in locator ? locator : { target: 'removeMessage', ...locator };
    }
    case 'newMessage': {
      const content = textOf(raw.content);
      if (content === null) return { problem: '"content" (the text of the new item) is required.' };
      const place = raw.place === 'after' ? 'after' : 'before';
      return { target: 'newItem', name: stringOr(raw.name), place, content };
    }
    case 'card':
      return parseCardChange(raw);
    case 'prefill': {
      const content = stringOr(raw.content, null);
      return content === null
        ? { problem: '"content" is required.' }
        : { target: 'prefill', content };
    }
    default:
      return { problem: `"target" must be one of ${PROMPT_TARGETS}.` };
  }
}

function parseCardChange(raw: Record<string, unknown>): Parsed {
  const content = stringOr(raw.content, null);
  const field = CHARACTER_FIELDS.find((item) => SENT_FIELD[item] === raw.field);
  if (field === undefined) return { problem: '"field" must be one of the listed card fields.' };
  return content === null
    ? { problem: '"content" is required.' }
    : { target: 'character', field, content };
}

function parseMessageChange(raw: Record<string, unknown>): Parsed {
  const locator = locatorOf(raw);
  if ('problem' in locator) return locator;
  const content = locator.find === null ? textOf(raw.content) : stringOr(raw.replace, null);
  if (content !== null) return { target: 'message', ...locator, content };
  return {
    problem:
      locator.find === null
        ? '"content" (the whole new text) is required, or give "find" and "replace".'
        : '"replace" (the new text for "find") is required.',
  };
}

function locatorOf(
  raw: Record<string, unknown>,
): { index: number | null; head: string; find: string | null } | { readonly problem: string } {
  const index =
    typeof raw.index === 'number' && Number.isInteger(raw.index) && raw.index > 0
      ? raw.index
      : null;
  const found = stringOr(raw.find);
  const find = found.length > 0 ? found : null;
  if (index === null && find === null) {
    return { problem: 'point the item by "index" and "head" (or by "find").' };
  }
  return { index, head: stringOr(raw.head), find };
}

function operationsOf(value: Record<string, unknown>): Parsed[] {
  if (!isUnknownArray(value.operations)) return [];
  const dictionary = stringOr(value.dictionary).trim();
  const scope = scopeOf(value, dictionary);
  const dialog = scope === 'chat' && typeof value.dialog === 'boolean' ? value.dialog : undefined;
  return value.operations.map((raw, at) => {
    const parsed = parseOperation(raw, scope, dictionary);
    const withDialog = 'problem' in parsed || dialog === undefined ? parsed : { ...parsed, dialog };
    return withPlace(withDialog, 'operations', at, raw);
  });
}

function parseOperation(raw: unknown, scope: DictionaryScope, dictionary: string): Parsed {
  if (!isRecord(raw)) return { problem: 'must be an object.' };
  const fields = fieldsOf(raw);
  const base = { target: 'dictionary', scope, dictionary } as const;
  if (raw.action === 'update' || raw.action === 'remove') return parseLocated(raw, base, fields);
  if (raw.action !== 'add') return { problem: '"action" must be one of add, update, remove.' };
  if (fields.content === undefined) return { problem: '"content" (the entry text) is required.' };
  const keys = fields.keys ?? [];
  if (keys.length === 0 && fields.constant !== true) {
    return { problem: 'give "keywords", or set "constant": true.' };
  }
  return {
    ...base,
    action: 'add',
    entry: null,
    current: '',
    keys,
    content: fields.content,
    constant: fields.constant === true,
    comment: fields.comment ?? '',
    enabled: fields.enabled !== false,
  };
}

function parseLocated(
  raw: Record<string, unknown>,
  base: Pick<DictionaryChange, 'target' | 'scope' | 'dictionary'>,
  fields: DictionaryFields,
): Parsed {
  const entry =
    typeof raw.entry === 'number' && Number.isInteger(raw.entry) && raw.entry > 0
      ? raw.entry
      : null;
  const current = stringOr(raw.current);
  if (entry === null && (raw.action === 'remove' || current.trim().length === 0)) {
    return { problem: '"entry" (the entry number, from 1) is required.' };
  }
  return raw.action === 'remove'
    ? { ...base, action: 'remove', entry, current }
    : { ...base, action: 'update', entry, current, ...withoutBlanks(fields) };
}

function withoutBlanks({ keys, comment, ...rest }: DictionaryFields): DictionaryFields {
  return {
    ...rest,
    ...(keys === undefined || keys.length === 0 ? {} : { keys }),
    ...(comment === undefined || comment.trim().length === 0 ? {} : { comment }),
  };
}

function fieldsOf(raw: Record<string, unknown>): DictionaryFields {
  const keys = isUnknownArray(raw.keywords)
    ? raw.keywords.filter((key): key is string => typeof key === 'string' && key.length > 0)
    : undefined;
  const content = textOf(raw.content);
  return {
    ...(keys === undefined ? {} : { keys }),
    ...(content === null ? {} : { content }),
    ...(typeof raw.constant === 'boolean' ? { constant: raw.constant } : {}),
    ...(typeof raw.comment === 'string' ? { comment: raw.comment } : {}),
    ...(typeof raw.enabled === 'boolean' ? { enabled: raw.enabled } : {}),
  };
}

function textOf(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value : null;
}
