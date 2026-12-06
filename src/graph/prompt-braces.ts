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

export function braceSpansOf(text: string): BraceSpan[] {
  const ranges = rawSpansOf(text);
  return ranges
    .map(({ open, close, end, pipes }) => ({
      open,
      close,
      depth: ranges.filter((outer) => outer.open < open && outer.end > end).length,
      pipes,
    }))
    .sort((a, b) => a.open - b.open);
}

function rawSpansOf(text: string): RawSpan[] {
  const closed: RawSpan[] = [];
  const opened: { readonly open: number; readonly pipes: number[] }[] = [];
  for (let at = 0; at < text.length; at++) {
    const char = text[at];
    if (char === ESCAPE) {
      at++;
    } else if (char === OPEN) {
      opened.push({ open: at, pipes: [] });
    } else if (char === PIPE) {
      opened.at(-1)?.pipes.push(at);
    } else if (char === CLOSE) {
      const start = opened.pop();
      if (start !== undefined) closed.push({ ...start, close: at, end: at });
    }
  }
  const unclosed = opened.map((start, index) => ({
    ...start,
    close: null,
    end: text.length + opened.length - index,
  }));
  return [...closed, ...unclosed];
}
