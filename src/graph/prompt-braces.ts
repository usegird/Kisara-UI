import { unmatchedBracketsOf } from '@/graph/prompt-bracket-match';

const OPEN = '{';
const CLOSE = '}';
const PIPE = '|';
const ESCAPE = '\\';

export interface BraceSpan {
  readonly open: number;
  readonly close: number | null;
  readonly depth: number;
  readonly pipes: readonly number[];
}

interface RawSpan {
  readonly open: number;
  readonly close: number | null;
  readonly end: number;
  readonly pipes: readonly number[];
}

interface OpenBrace {
  readonly open: number;
  readonly pipes: number[];
}

export function braceSpansOf(
  text: string,
  unmatched: ReadonlySet<number> = new Set(unmatchedBracketsOf(text, null)),
): BraceSpan[] {
  const ranges = rawSpansOf(text, unmatched);
  return ranges
    .map(({ open, close, end, pipes }) => ({
      open,
      close,
      depth: ranges.filter((outer) => outer.open < open && outer.end > end).length,
      pipes,
    }))
    .sort((a, b) => a.open - b.open);
}

function rawSpansOf(text: string, unmatched: ReadonlySet<number>): RawSpan[] {
  const closed: RawSpan[] = [];
  const opened: OpenBrace[] = [];
  const unclosed: OpenBrace[] = [];
  for (let at = 0; at < text.length; at++) {
    const char = text[at];
    if (char === ESCAPE) {
      at++;
    } else if (char === OPEN) {
      (unmatched.has(at) ? unclosed : opened).push({ open: at, pipes: [] });
    } else if (char === PIPE) {
      nearestOf(opened.at(-1), unclosed.at(-1))?.pipes.push(at);
    } else if (char === CLOSE && !unmatched.has(at)) {
      const start = opened.pop();
      if (start !== undefined) closed.push({ ...start, close: at, end: at });
    }
  }
  const open = [...unclosed, ...opened].sort((a, b) => a.open - b.open);
  return [
    ...closed,
    ...open.map((start, index) => ({
      ...start,
      close: null,
      end: text.length + open.length - index,
    })),
  ];
}

function nearestOf(a: OpenBrace | undefined, b: OpenBrace | undefined): OpenBrace | undefined {
  if (a === undefined) return b;
  if (b === undefined) return a;
  return a.open > b.open ? a : b;
}
