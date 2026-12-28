import type { Dictionary } from '@/chat/dictionary';
import { loreInsertion, type LoreEntry, type LoreResult } from '@/chat/lore';
import type { LoreReason } from '@/chat/lore-match';
import { entryTitle } from '@/chat/outline';
import { estimateText } from '@/chat/tokens';
import type { PromptRole } from '@/chat/types';

export type AdditionalInfoRow =
  | {
      readonly kind: 'entry';
      readonly key: string;
      readonly dictionary: string;
      readonly entry: LoreEntry;
      readonly role: PromptRole;
      readonly reason: LoreReason;
      readonly tokens: number;
    }
  | { readonly kind: 'history'; readonly key: string; readonly count: number }
  | { readonly kind: 'message'; readonly key: string }
  | { readonly kind: 'overBudget'; readonly key: string; readonly names: readonly string[] };

export interface AdditionalInfoInput {
  readonly own: readonly Dictionary[];
  readonly dictionaries: Readonly<Record<string, Dictionary>>;
  readonly enabledIds: readonly string[];
  readonly result: Pick<LoreResult, 'reasons' | 'overBudget'>;
  readonly ratio: number;
  readonly historyCount: number;
}

interface Placed {
  readonly dictionary: Dictionary;
  readonly entry: LoreEntry;
  readonly index: number;
  readonly source: number;
  readonly reason: LoreReason;
}

function booksOf(input: AdditionalInfoInput): Dictionary[] {
  const shared = input.enabledIds.flatMap((id) => input.dictionaries[id] ?? []);
  return [...shared, ...input.own];
}

function placedEntries(input: AdditionalInfoInput): Placed[] {
  return booksOf(input).flatMap((dictionary, source) => {
    const reasons = input.result.reasons.get(dictionary.id);
    return dictionary.entries.flatMap((entry, index) => {
      const reason = reasons?.get(index);
      return reason === undefined ? [] : [{ dictionary, entry, index, source, reason }];
    });
  });
}

function overBudgetRows(input: AdditionalInfoInput): AdditionalInfoRow[] {
  const names = booksOf(input).flatMap((dictionary) => {
    const over = input.result.overBudget.get(dictionary.id);
    return dictionary.entries.flatMap((entry, index) =>
      over?.has(index) === true ? [`${dictionary.name}:${entryTitle(entry)}`] : [],
    );
  });
  return names.length === 0 ? [] : [{ kind: 'overBudget', key: ':over-budget', names }];
}

const sideRank = (entry: LoreEntry): number => (entry.side === 'before' ? 0 : 1);

function entryRow(item: Placed, ratio: number): AdditionalInfoRow {
  return {
    kind: 'entry',
    key: `${item.dictionary.id}:${item.index}`,
    dictionary: item.dictionary.name,
    entry: item.entry,
    role: item.entry.depth?.role ?? 'system',
    reason: item.reason,
    tokens: Math.round(estimateText(item.entry.content) * ratio),
  };
}

interface LoreRows {
  readonly additional: readonly AdditionalInfoRow[];
  readonly history: readonly AdditionalInfoRow[];
}

export function loreRows(input: AdditionalInfoInput): LoreRows {
  const additional: AdditionalInfoRow[] = [];
  const placed = placedEntries(input);
  const total = input.historyCount;
  const insertion = (item: Placed) => loreInsertion(item.entry, total);
  const anchored = placed
    .filter((item) => insertion(item) === null)
    .sort(
      (a, b) =>
        a.source - b.source ||
        sideRank(a.entry) - sideRank(b.entry) ||
        a.entry.order - b.entry.order ||
        a.index - b.index,
    );
  additional.push(...anchored.map((item) => entryRow(item, input.ratio)), ...overBudgetRows(input));

  const depthOf = (item: Placed): number => Math.min(insertion(item)?.depth ?? 0, total);
  const inserted = placed
    .filter((item) => insertion(item) !== null)
    .sort(
      (a, b) =>
        depthOf(b) - depthOf(a) ||
        a.source - b.source ||
        a.entry.order - b.entry.order ||
        a.index - b.index,
    );
  const history: AdditionalInfoRow[] = [];
  const span = (from: number, to: number, followed: boolean): void => {
    const withMessage = to === 0 && from > 0;
    const count = from - to - (withMessage ? 1 : 0);
    if (count > 0) history.push({ kind: 'history', key: `:history:${from}`, count });
    if (withMessage && followed) history.push({ kind: 'message', key: ':message' });
  };
  let remaining = total;
  for (const item of inserted) {
    span(remaining, depthOf(item), true);
    remaining = depthOf(item);
    history.push(entryRow(item, input.ratio));
  }
  span(remaining, 0, false);
  return { additional, history };
}
