const ESCAPE = '\\';

const KINDS: readonly (readonly [string, string])[] = [
  ['{', '}'],
  ['(', ')'],
  ['[', ']'],
];

const MAX_TOKENS_FOR_CROSSING = 300;

export interface BracketMemory {
  readonly text: string;
  readonly unmatched: readonly number[];
}

interface Token {
  readonly at: number;
  readonly kind: number;
  readonly open: boolean;
}

type Pair = readonly [number, number];

interface Edit {
  readonly start: number;
  readonly removedEnd: number;
  readonly insertedEnd: number;
  readonly delta: number;
}

export function unmatchedBracketsOf(text: string, previous: BracketMemory | null): number[] {
  const tokens = tokensOf(text);
  const byKind = KINDS.map((_, kind) => tokens.filter((token) => token.kind === kind));
  const hints = previous === null ? null : hintsOf(previous, text);
  const canonicalPairs = byKind.map((list) => pairsOf(list, new Set(leftoverOf(list, new Set()))));
  return byKind
    .flatMap((list, kind) => {
      const others = canonicalPairs.filter((_, at) => at !== kind).flat();
      const groups = hints === null ? [] : [hints.kept, hints.edited];
      return chooseUnmatched(list, groups, others);
    })
    .sort((a, b) => a - b);
}

export function pairsOfText(text: string, unmatched: ReadonlySet<number>): Pair[] {
  const tokens = tokensOf(text);
  return KINDS.flatMap((_, kind) =>
    pairsOf(
      tokens.filter((token) => token.kind === kind),
      unmatched,
    ),
  );
}

function chooseUnmatched(
  tokens: readonly Token[],
  groups: readonly (readonly number[])[],
  others: readonly Pair[],
): number[] {
  const total = leftoverOf(tokens, new Set()).length;
  const chosen = new Set<number>();
  const positions = new Set(tokens.map((token) => token.at));
  const fits = (at: number): boolean => {
    const trial = new Set([...chosen, at]);
    return leftoverOf(tokens, trial).length + trial.size === total;
  };
  for (const at of groups.flat()) {
    if (chosen.size < total && positions.has(at) && !chosen.has(at) && fits(at)) chosen.add(at);
  }
  if (others.length > 0 && tokens.length <= MAX_TOKENS_FOR_CROSSING) {
    while (chosen.size < total) chosen.add(leastCrossingOf(tokens, chosen, others, fits));
  }
  return [...chosen, ...leftoverOf(tokens, chosen)];
}

function leastCrossingOf(
  tokens: readonly Token[],
  chosen: ReadonlySet<number>,
  others: readonly Pair[],
  fits: (at: number) => boolean,
): number {
  const canonical = leftoverOf(tokens, chosen);
  let best = canonical[0] ?? -1;
  let bestCount = crossingCountOf(tokens, new Set([...chosen, best]), others);
  for (const token of tokens) {
    if (chosen.has(token.at) || token.at === best || !fits(token.at)) continue;
    const count = crossingCountOf(tokens, new Set([...chosen, token.at]), others);
    if (count < bestCount) {
      best = token.at;
      bestCount = count;
    }
  }
  return best;
}

function crossingCountOf(
  tokens: readonly Token[],
  chosen: ReadonlySet<number>,
  others: readonly Pair[],
): number {
  const unmatched = new Set([...chosen, ...leftoverOf(tokens, chosen)]);
  let count = 0;
  for (const [open, close] of pairsOf(tokens, unmatched)) {
    count += others.filter(([a, b]) => (open < a && a < close) !== (open < b && b < close)).length;
  }
  return count;
}

function hintsOf(
  previous: BracketMemory,
  text: string,
): { readonly kept: number[]; readonly edited: number[] } | null {
  const edit = editOf(previous.text, text);
  if (edit === null) return null;
  const mapped = (at: number): number | null => {
    if (at < edit.start) return at;
    return at >= edit.removedEnd ? at + edit.delta : null;
  };
  const kept = previous.unmatched.map(mapped).filter((at) => at !== null);
  const partners = pairsOfText(previous.text, new Set(previous.unmatched)).flatMap(([a, b]) => {
    const [from, to] = [mapped(a), mapped(b)];
    if (from === null && to !== null) return [to];
    return from !== null && to === null ? [from] : [];
  });
  const inserted = tokensOf(text)
    .map((token) => token.at)
    .filter((at) => at >= edit.start && at < edit.insertedEnd);
  return { kept, edited: [...partners, ...inserted] };
}

function editOf(before: string, after: string): Edit | null {
  const limit = Math.min(before.length, after.length);
  let start = 0;
  while (start < limit && before[start] === after[start]) start++;
  let tail = 0;
  while (
    tail < limit - start &&
    before[before.length - 1 - tail] === after[after.length - 1 - tail]
  ) {
    tail++;
  }
  if (start + tail === 0) return null;
  return {
    start,
    removedEnd: before.length - tail,
    insertedEnd: after.length - tail,
    delta: after.length - before.length,
  };
}

function tokensOf(text: string): Token[] {
  const tokens: Token[] = [];
  for (let at = 0; at < text.length; at++) {
    const char = text[at];
    if (char === ESCAPE) {
      at++;
      continue;
    }
    const kind = KINDS.findIndex(([open, close]) => char === open || char === close);
    if (kind >= 0) tokens.push({ at, kind, open: char === KINDS[kind]?.[0] });
  }
  return tokens;
}

function leftoverOf(tokens: readonly Token[], excluded: ReadonlySet<number>): number[] {
  const opened: number[] = [];
  const extra: number[] = [];
  for (const token of tokens) {
    if (excluded.has(token.at)) continue;
    if (token.open) opened.push(token.at);
    else if (opened.pop() === undefined) extra.push(token.at);
  }
  return [...extra, ...opened];
}

function pairsOf(tokens: readonly Token[], unmatched: ReadonlySet<number>): Pair[] {
  const opened: number[] = [];
  const pairs: Pair[] = [];
  for (const token of tokens) {
    if (unmatched.has(token.at)) continue;
    if (token.open) {
      opened.push(token.at);
      continue;
    }
    const open = opened.pop();
    if (open !== undefined) pairs.push([open, token.at]);
  }
  return pairs;
}
