import { PREFILL_ID } from '@/chat/assemble';
import { EMPTY_CHARACTER } from '@/chat/card';
import type { Dictionary } from '@/chat/dictionary';
import type { OwnLorebook } from '@/chat/lore';
import { addPromptItem, removePromptItem, updatePrefill, updatePromptItem } from '@/chat/prompt';
import { applyDictionaryChange, type BookNaming } from '@/chat/prompt-edit-dictionary';
import type { EditCharacterField } from '@/chat/prompt-edit-fields';
import { ADDITIONAL_INFO_ROW, changedRowsOf, withFieldMarkers } from '@/chat/prompt-edit-rows';
import { isReservedBookName } from '@/chat/reserved-book';
import type { Chat, PromptComposition, PromptItem } from '@/chat/types';

export type DictionaryScope = 'chat' | 'global';

export interface DictionaryFields {
  readonly keys?: readonly string[] | undefined;
  readonly content?: string | undefined;
  readonly constant?: boolean | undefined;
  readonly comment?: string | undefined;
  readonly enabled?: boolean | undefined;
}

export interface ItemLocator {
  readonly index: number | null;
  readonly head: string;
  readonly find: string | null;
}

export type EditChange =
  | ({ readonly target: 'message'; readonly content: string } & ItemLocator)
  | ({ readonly target: 'removeMessage' } & ItemLocator)
  | {
      readonly target: 'newItem';
      readonly name: string;
      readonly place: 'before' | 'after';
      readonly content: string;
    }
  | { readonly target: 'character'; readonly field: EditCharacterField; readonly content: string }
  | { readonly target: 'prefill'; readonly content: string }
  | ({
      readonly target: 'dictionary';
      readonly scope: DictionaryScope;
      readonly dictionary: string;
      readonly action: 'add' | 'update' | 'remove';
      readonly entry: number | null;
      readonly current: string;
      readonly dialog?: boolean | undefined;
    } & DictionaryFields);

export interface EditProposal {
  readonly title: string;
  readonly changes: readonly EditChange[];
}

export type EditSkipReason =
  | 'notFound'
  | 'headMismatch'
  | 'findCount'
  | 'marker'
  | 'noDictionary'
  | 'entryMismatch'
  | 'notAllowed';

export type EditTarget = Pick<Chat, 'prompt' | 'character' | 'lorebooks'> & {
  readonly globals: readonly Dictionary[];
};

export interface EditContext extends BookNaming {
  readonly itemIdAt: (index: number) => string | null;
  readonly expand?: ((text: string) => string) | undefined;
  readonly allows?: ((change: EditChange) => boolean) | undefined;
}

export interface EditStep {
  readonly at: number | null;
  readonly before: EditTarget;
  readonly after: EditTarget;
}

export interface AppliedEdit {
  readonly next: EditTarget;
  readonly applied: number;
  readonly changedRows: readonly string[];
  readonly skips: readonly { readonly at: number; readonly reason: EditSkipReason }[];
  readonly replaced: readonly number[];
  readonly steps: readonly EditStep[];
}

export function editTargetOf(chat: Chat, globals: readonly Dictionary[] = []): EditTarget {
  return { prompt: chat.prompt, character: chat.character, lorebooks: chat.lorebooks, globals };
}

export function applyEdit(
  target: EditTarget,
  proposal: EditProposal,
  context: EditContext,
): AppliedEdit {
  let next = target;
  const fields: EditCharacterField[] = [];
  const rows = new Set<string>();
  const skips: { at: number; reason: EditSkipReason }[] = [];
  const replaced: number[] = [];
  const steps: EditStep[] = [];
  proposal.changes.forEach((change, at) => {
    const allowed = context.allows === undefined || context.allows(change);
    const written = allowed
      ? writeChange(next, change, context)
      : { reason: 'notAllowed' as const };
    if ('reason' in written) {
      skips.push({ at, reason: written.reason });
      return;
    }
    steps.push({ at, before: next, after: written.next });
    next = written.next;
    if (written.replaced) replaced.push(at);
    if (change.target === 'character') fields.push(change.field);
    written.rows.forEach((row) => rows.add(row));
  });
  const prompt =
    next.character === null ? next.prompt : withFieldMarkers(next.prompt, next.character, fields);
  if (prompt !== next.prompt) {
    const marked = { ...next, prompt };
    steps.push({ at: null, before: next, after: marked });
    next = marked;
  }
  return {
    next,
    applied: proposal.changes.length - skips.length,
    changedRows: changedRowsOf(prompt, rows, fields),
    skips,
    replaced,
    steps,
  };
}

interface ChangeWrite {
  readonly next: EditTarget;
  readonly rows: readonly string[];
  readonly replaced: boolean;
}

function writeChange(
  target: EditTarget,
  change: EditChange,
  context: EditContext,
): ChangeWrite | { readonly reason: EditSkipReason } {
  if (change.target === 'character') {
    const character = {
      ...(target.character ?? EMPTY_CHARACTER),
      [change.field]: change.content,
    };
    return { next: { ...target, character }, rows: [], replaced: false };
  }
  if (change.target === 'dictionary') {
    const books = { lorebooks: target.lorebooks ?? [], globals: target.globals };
    const written = applyDictionaryChange(books, change, context);
    if ('reason' in written) return written;
    const lorebooks = lorebooksOf(target, written.books.lorebooks);
    return {
      next: { ...target, lorebooks, globals: written.books.globals },
      rows: [ADDITIONAL_INFO_ROW],
      replaced: written.replaced,
    };
  }
  const written = writeToPrompt(target.prompt, change, context);
  if ('reason' in written) return written;
  return {
    next: { ...target, prompt: written.prompt },
    rows: written.rows,
    replaced: written.replaced === true,
  };
}

function lorebooksOf(
  target: EditTarget,
  books: readonly OwnLorebook[],
): readonly OwnLorebook[] | undefined {
  return target.lorebooks === undefined && books.length === 0 ? undefined : books;
}

type PromptWrite =
  | {
      readonly prompt: PromptComposition;
      readonly rows: readonly string[];
      readonly replaced?: boolean;
    }
  | { readonly reason: EditSkipReason };

function writeToPrompt(
  prompt: PromptComposition,
  change: Exclude<EditChange, { target: 'character' | 'dictionary' }>,
  context: EditContext,
): PromptWrite {
  switch (change.target) {
    case 'newItem': {
      if (isReservedBookName(change.name.trim())) return { reason: 'notAllowed' };
      const same = sameNameItem(prompt.items, change.name);
      if (same !== undefined) {
        const enabled = change.content.trim().length > 0 ? true : same.enabled;
        const next = updatePromptItem(prompt, same.id, { content: change.content, enabled });
        return { prompt: next ?? prompt, rows: [same.id], replaced: true };
      }
      const id = context.newId();
      const added = addPromptItem(prompt, id, change.place, change.name);
      return {
        prompt: updatePromptItem(added, id, { content: change.content }) ?? added,
        rows: [id],
      };
    }
    case 'prefill':
      return {
        prompt: updatePrefill(prompt, { content: change.content, enabled: true }) ?? prompt,
        rows: [PREFILL_ID],
      };
    case 'message':
    case 'removeMessage':
      return writeLocated(prompt, change, context);
  }
}

function writeLocated(
  prompt: PromptComposition,
  change: Extract<EditChange, { target: 'message' | 'removeMessage' }>,
  context: EditContext,
): PromptWrite {
  const found = locateItem(prompt.items, change, context);
  if ('reason' in found) return found;
  const { item } = found;
  if (change.target === 'removeMessage') {
    const removed = removePromptItem(prompt, item.id);
    return removed === null ? { reason: 'marker' } : { prompt: removed, rows: [] };
  }
  const content =
    change.find === null ? change.content : item.content.replace(change.find, () => change.content);
  const enabled = content.trim().length > 0 ? true : item.enabled;
  return {
    prompt: updatePromptItem(prompt, item.id, { content, enabled }) ?? prompt,
    rows: [item.id],
  };
}

function locateItem(
  items: readonly PromptItem[],
  locator: ItemLocator,
  context: EditContext,
): { readonly item: PromptItem } | { readonly reason: EditSkipReason } {
  const { index, head, find } = locator;
  if (index === null) {
    if (find === null) return { reason: 'notFound' };
    const hits = items.filter((item) => item.marker === null && countOf(item.content, find) > 0);
    const item = hits[0];
    return hits.length === 1 && item !== undefined && countOf(item.content, find) === 1
      ? { item }
      : { reason: 'findCount' };
  }
  const id = context.itemIdAt(index);
  const item = id === null ? undefined : items.find((entry) => entry.id === id);
  if (item === undefined) return { reason: 'notFound' };
  if (item.marker !== null) return { reason: 'marker' };
  if (!headMatches(item.content, head, context.expand)) return { reason: 'headMismatch' };
  if (find !== null && countOf(item.content, find) !== 1) return { reason: 'findCount' };
  return { item };
}

export function headMatches(
  content: string,
  head: string,
  expand: ((text: string) => string) | undefined,
): boolean {
  const wanted = squeeze(head.replace(/(?:…|\.\.\.)\s*$/u, ''));
  if (wanted.length === 0) return true;
  const texts = expand === undefined ? [content] : [content, expand(content)];
  return texts.some((text) => squeeze(text).startsWith(wanted));
}

function sameNameItem(items: readonly PromptItem[], name: string): PromptItem | undefined {
  const wanted = name.trim();
  if (wanted.length === 0) return undefined;
  return items.find((item) => item.marker === null && item.name.trim() === wanted);
}

function squeeze(text: string): string {
  return text.replace(/\s+/gu, ' ').trim();
}

function countOf(text: string, part: string): number {
  return part.length === 0 ? 0 : text.split(part).length - 1;
}
