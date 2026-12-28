import { EMPTY_CHARACTER } from '@/chat/card';
import type { Dictionary } from '@/chat/dictionary';
import type { LoreEntry, OwnLorebook } from '@/chat/lore';
import type { EditChange, EditStep, EditTarget } from '@/chat/prompt-edit';
import { CHARACTER_FIELDS } from '@/chat/prompt-edit-fields';
import type { CharacterFields, PromptComposition, PromptItem } from '@/chat/types';

export interface ChangeTexts {
  readonly before: string | null;
  readonly after: string | null;
}

type Book = OwnLorebook | Dictionary;

interface Difference<T> {
  readonly at: number;
  readonly before: T | undefined;
  readonly after: T | undefined;
}

export function changeTextsOf(change: EditChange, step: EditStep | undefined): ChangeTexts {
  const written = writtenText(change);
  if (step === undefined) return { before: null, after: written };
  const texts = appliedTexts(change, step);
  if (texts === null || texts.before === texts.after) return { before: null, after: written };
  return { before: texts.before === '' ? null : texts.before, after: texts.after };
}

export function revertEdit(current: EditTarget, steps: readonly EditStep[]): EditTarget {
  return [...steps].reverse().reduce(revertStep, current);
}

function revertStep(current: EditTarget, { before, after }: EditStep): EditTarget {
  return {
    prompt: revertPrompt(current.prompt, before.prompt, after.prompt),
    character: revertCharacter(current.character, before.character, after.character),
    lorebooks: revertLorebooks(current.lorebooks, before.lorebooks, after.lorebooks),
    globals: revertBooks(current.globals, before.globals, after.globals),
  };
}

function revertPrompt(
  current: PromptComposition,
  before: PromptComposition,
  after: PromptComposition,
): PromptComposition {
  if (before === after) return current;
  return {
    ...current,
    items: revertItems(current.items, before.items, after.items),
    prefill: before.prefill === after.prefill ? current.prefill : before.prefill,
  };
}

function revertItems(
  current: readonly PromptItem[],
  before: readonly PromptItem[],
  after: readonly PromptItem[],
): readonly PromptItem[] {
  const was = new Map(before.map((item) => [item.id, item]));
  const now = new Map(after.map((item) => [item.id, item]));
  const items = current.flatMap((item) => {
    if (!now.has(item.id)) return [item];
    const previous = was.get(item.id);
    if (previous === undefined) return [];
    return [previous === now.get(item.id) ? item : previous];
  });
  before.forEach((item, index) => {
    if (now.has(item.id) || items.some((other) => other.id === item.id)) return;
    const ahead = new Set(before.slice(0, index).map((other) => other.id));
    items.splice(items.findLastIndex((other) => ahead.has(other.id)) + 1, 0, item);
  });
  return items;
}

function revertCharacter(
  current: CharacterFields | null,
  before: CharacterFields | null,
  after: CharacterFields | null,
): CharacterFields | null {
  if (before === after || current === null || after === null) return current;
  let next = current;
  for (const field of CHARACTER_FIELDS) {
    const previous = before?.[field] ?? '';
    if (previous !== after[field]) next = { ...next, [field]: previous };
  }
  const blank = JSON.stringify(next) === JSON.stringify(EMPTY_CHARACTER);
  return before === null && blank ? null : next;
}

function revertLorebooks(
  current: EditTarget['lorebooks'],
  before: EditTarget['lorebooks'],
  after: EditTarget['lorebooks'],
): EditTarget['lorebooks'] {
  if (before === after || current === undefined) return current;
  const books = revertBooks(current, before ?? [], after ?? []).map((book) => {
    const was = before?.find((item) => item.id === book.id);
    const now = after?.find((item) => item.id === book.id);
    if (was === undefined || now === undefined) return book;
    return {
      ...book,
      ...(was.off === now.off ? {} : { off: was.off }),
      ...(was.dialog === now.dialog ? {} : { dialog: was.dialog }),
    };
  });
  return before === undefined && books.length === 0 ? undefined : books;
}

function revertBooks<T extends Book>(
  current: readonly T[],
  before: readonly T[],
  after: readonly T[],
): readonly T[] {
  if (before === after) return current;
  return current.flatMap((book) => {
    const was = before.find((item) => item.id === book.id);
    const now = after.find((item) => item.id === book.id);
    if (now === undefined || was === now) return [book];
    const entries = revertEntries(book.entries, was?.entries ?? [], now.entries);
    return was === undefined && entries.length === 0 ? [] : [{ ...book, entries }];
  });
}

function revertEntries(
  current: readonly LoreEntry[],
  was: readonly LoreEntry[],
  now: readonly LoreEntry[],
): readonly LoreEntry[] {
  const difference = differenceOf(was, now);
  if (difference === null) return current;
  const { at, before, after } = difference;
  if (after === undefined) return before === undefined ? current : inserted(current, at, before);
  const found = entryIndexOf(current, after);
  if (found < 0) return current;
  return current.flatMap((entry, index) => {
    if (index !== found) return [entry];
    return before === undefined ? [] : [before];
  });
}

function inserted(
  entries: readonly LoreEntry[],
  at: number,
  entry: LoreEntry,
): readonly LoreEntry[] {
  return [...entries.slice(0, at), entry, ...entries.slice(at)];
}

function entryIndexOf(entries: readonly LoreEntry[], entry: LoreEntry): number {
  const text = JSON.stringify(entry);
  const same = entries.findIndex((item) => JSON.stringify(item) === text);
  if (same >= 0 || entry.comment.length === 0) return same;
  return entries.findIndex((item) => item.comment === entry.comment);
}

function differenceOf<T>(before: readonly T[], after: readonly T[]): Difference<T> | null {
  const at = Array.from({ length: Math.max(before.length, after.length) }).findIndex(
    (_, index) => before[index] !== after[index],
  );
  if (at < 0) return null;
  if (after.length > before.length) return { at, before: undefined, after: after[at] };
  if (after.length < before.length) return { at, before: before[at], after: undefined };
  return { at, before: before[at], after: after[at] };
}

function appliedTexts(change: EditChange, { before, after }: EditStep): ChangeTexts | null {
  switch (change.target) {
    case 'character':
      return {
        before: before.character?.[change.field] ?? '',
        after: after.character?.[change.field] ?? '',
      };
    case 'prefill':
      return { before: before.prompt.prefill.content, after: after.prompt.prefill.content };
    case 'dictionary':
      return textsOf(entryDifferenceOf(before, after));
    case 'message':
      if (change.find !== null) return { before: change.find, after: change.content };
      return textsOf(differenceOf(before.prompt.items, after.prompt.items));
    default:
      return textsOf(differenceOf(before.prompt.items, after.prompt.items));
  }
}

function entryDifferenceOf(before: EditTarget, after: EditTarget): Difference<LoreEntry> | null {
  const was: readonly Book[] = [...(before.lorebooks ?? []), ...before.globals];
  const now: readonly Book[] = [...(after.lorebooks ?? []), ...after.globals];
  const book = now.find((item) => !was.includes(item));
  const previous = was.find((item) => item.id === book?.id);
  return differenceOf(previous?.entries ?? [], book?.entries ?? []);
}

function textsOf(difference: Difference<{ readonly content: string }> | null): ChangeTexts | null {
  if (difference === null) return null;
  return {
    before: difference.before?.content ?? null,
    after: difference.after?.content ?? null,
  };
}

function writtenText(change: EditChange): string | null {
  if (change.target === 'removeMessage') return null;
  const { content = '' } = change;
  return content.length > 0 ? content : null;
}
