import { blankDictionaryEntry, type Dictionary } from '@/chat/dictionary';
import type { LoreEntry, OwnLorebook } from '@/chat/lore';
import { entryTitle, withBookDialog } from '@/chat/outline';
import type { DictionaryFields, EditChange, EditSkipReason } from '@/chat/prompt-edit';
import { isReservedBookName, MEMORY_BOOK } from '@/chat/reserved-book';

export const MEMORY_PRIORITY = 1000;

const DATE_PREFIX = /^\d{4}-\d{2}-\d{2} /u;

export interface BookNaming {
  readonly newId: () => string;
  readonly lorebookName: string;
  readonly memory?: { readonly today: string } | undefined;
}

interface Books {
  readonly lorebooks: readonly OwnLorebook[];
  readonly globals: readonly Dictionary[];
}

type DictionaryChange = Extract<EditChange, { target: 'dictionary' }>;

interface BooksWrite {
  readonly books: Books;
  readonly replaced: boolean;
}

export function applyDictionaryChange(
  books: Books,
  change: DictionaryChange,
  naming: BookNaming,
): BooksWrite | { readonly reason: EditSkipReason } {
  if (change.scope === 'global') {
    const at = books.globals.findIndex((book) => book.name === change.dictionary);
    const book = books.globals[at];
    if (book === undefined) return { reason: 'noDictionary' };
    const entries = editEntries(book.entries, change, naming, book.name);
    if ('reason' in entries) return entries;
    const globals = books.globals.map((item, index) =>
      index === at ? { ...item, entries: entries.entries } : item,
    );
    return { books: { ...books, globals }, replaced: entries.replaced };
  }
  const name = change.dictionary.length > 0 ? change.dictionary : '';
  if (isReservedBookName(name)) return { reason: 'notAllowed' };
  const at = name.length > 0 ? books.lorebooks.findIndex((book) => book.name === name) : 0;
  const book = books.lorebooks[at];
  if (book === undefined) {
    if (change.action !== 'add') return { reason: 'noDictionary' };
    const added = addedBook(name, naming);
    const entries = editEntries([], change, naming, added.name);
    if ('reason' in entries) return entries;
    const lorebooks = [...books.lorebooks, { ...added, entries: entries.entries }];
    const next = { ...books, lorebooks: withChangeDialog(lorebooks, added.id, change.dialog) };
    return { books: next, replaced: false };
  }
  const entries = editEntries(book.entries, change, naming, book.name);
  if ('reason' in entries) return entries;
  const { off, ...kept } = book;
  void off;
  const written: OwnLorebook = { ...kept, entries: entries.entries };
  const lorebooks = books.lorebooks.map((item, index) => (index === at ? written : item));
  const next = { ...books, lorebooks: withChangeDialog(lorebooks, book.id, change.dialog) };
  return { books: next, replaced: entries.replaced };
}

function withChangeDialog(
  lorebooks: readonly OwnLorebook[],
  bookId: string,
  dialog: boolean | undefined,
): readonly OwnLorebook[] {
  return dialog === undefined ? lorebooks : withBookDialog(lorebooks, bookId, dialog);
}

function addedBook(name: string, naming: BookNaming): OwnLorebook {
  return { id: naming.newId(), name: name.length > 0 ? name : naming.lorebookName, entries: [] };
}

interface EntriesWrite {
  readonly entries: readonly LoreEntry[];
  readonly replaced: boolean;
}

function editEntries(
  entries: readonly LoreEntry[],
  change: DictionaryChange,
  naming: BookNaming,
  bookName: string,
): EntriesWrite | { readonly reason: EditSkipReason } {
  const memory = bookName === MEMORY_BOOK ? naming.memory : undefined;
  if (change.action === 'add') {
    const title = change.comment?.trim() ?? '';
    const same =
      title.length > 0 ? entries.findIndex((entry) => sameTitle(entry.comment, title)) : -1;
    if (same < 0) return { entries: [...entries, addedEntry(change, memory)], replaced: false };
    return { entries: rewritten(entries, same, change, memory), replaced: true };
  }
  const at = change.entry === null ? titleAt(entries, change.current) : change.entry - 1;
  const entry = entries[at];
  if (entry === undefined || !sameTitle(entryTitle(entry), change.current)) {
    return { reason: 'entryMismatch' };
  }
  if (change.action === 'remove') {
    return { entries: entries.filter((_, index) => index !== at), replaced: false };
  }
  return { entries: rewritten(entries, at, change, memory), replaced: false };
}

function rewritten(
  entries: readonly LoreEntry[],
  at: number,
  change: DictionaryChange,
  memory: BookNaming['memory'],
): readonly LoreEntry[] {
  return entries.map((item, index) => {
    if (index !== at) return item;
    const next = { ...item, ...writtenFields(change) };
    return memory === undefined ? next : withDate(next, memory.today);
  });
}

function addedEntry(change: DictionaryChange, memory: BookNaming['memory']): LoreEntry {
  const base: LoreEntry = { ...blankDictionaryEntry(), ...writtenFields(change) };
  if (memory === undefined) return base;
  const entry = { ...base, semantic: true, probability: 100, priority: MEMORY_PRIORITY };
  return withDate(entry, memory.today);
}

function writtenFields(fields: DictionaryFields): Partial<LoreEntry> {
  return {
    ...(fields.keys === undefined ? {} : { keys: fields.keys }),
    ...(fields.content === undefined ? {} : { content: fields.content }),
    ...(fields.constant === undefined ? {} : { constant: fields.constant }),
    ...(fields.comment === undefined ? {} : { comment: fields.comment }),
    ...(fields.enabled === undefined ? {} : { enabled: fields.enabled }),
  };
}

function withDate(entry: LoreEntry, today: string): LoreEntry {
  return { ...entry, comment: `${today} ${withoutDate(entry.comment)}` };
}

export function withoutDate(comment: string): string {
  return comment.replace(DATE_PREFIX, '');
}

function titleAt(entries: readonly LoreEntry[], current: string): number {
  const hits = entries.flatMap((entry, at) => (sameTitle(entryTitle(entry), current) ? [at] : []));
  return hits.length === 1 ? (hits[0] ?? -1) : -1;
}

function sameTitle(comment: string, current: string): boolean {
  const norm = (text: string): string => withoutDate(text.trim()).replace(/\s+/gu, ' ');
  return norm(comment) === norm(current);
}
