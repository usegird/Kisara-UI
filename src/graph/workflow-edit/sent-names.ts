import type { NodeId } from '@/graph/types';
import { nodeIdOfCard, type CardNumbers } from '@/graph/workflow-edit/card-numbers';
import type { EditDraft } from '@/graph/workflow-edit/edit-types';

const UNNAMED = '(no number until the next message)';
const ADDED_PREFIX = 'new';
const MAX_SHIFTS = 20;

type NamedDraft = Pick<EditDraft, 'cards' | 'refs'>;

export function sentNamesOf({ cards, refs }: NamedDraft): CardNumbers {
  return new Map([...[...refs].map(([ref, id]) => [id, ref] as const), ...cards]);
}

export function sentNameOf(names: CardNumbers, id: NodeId): string {
  return names.get(id) ?? UNNAMED;
}

export function nodeIdOfName({ cards, refs }: NamedDraft, name: string): NodeId | null {
  return refs.get(name) ?? nodeIdOfCard(cards, name);
}

export function freshRef(refs: EditDraft['refs']): string {
  let count = 1;
  while (refs.has(ADDED_PREFIX + String(count))) count += 1;
  return ADDED_PREFIX + String(count);
}

interface Shift {
  readonly from: string;
  readonly to: string;
  readonly length: number;
}

export function screenShifts(names: CardNumbers, shown: CardNumbers): string[] {
  const shifts: Shift[] = [];
  for (const [id, to] of shown) {
    const from = names.get(id);
    if (from === undefined || from === to || innerPartOf(from) === innerPartOf(to)) continue;
    const last = shifts.at(-1);
    if (last && stepped(last.from, last.length) === from && stepped(last.to, last.length) === to) {
      shifts[shifts.length - 1] = { ...last, length: last.length + 1 };
    } else shifts.push({ from, to, length: 1 });
  }
  return shifts.slice(0, MAX_SHIFTS).map(({ from, to, length }) => {
    const verb = length === 1 ? 'is' : 'are';
    return `${rangeText(from, length)} ${verb} ${rangeText(to, length)} on screen`;
  });
}

function innerPartOf(name: string): string | symbol {
  const inner = /^#\d+\.(\d+)$/.exec(name)?.[1];
  return inner ?? Symbol(name);
}

function rangeText(first: string, length: number): string {
  return length === 1 ? first : `${first}..${stepped(first, length - 1) ?? ''}`;
}

function stepped(card: string, by: number): string | undefined {
  const number = /^#(\d+)$/.exec(card)?.[1];
  return number === undefined ? undefined : `#${String(Number(number) + by)}`;
}
