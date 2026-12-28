const WORD_START = 1;
const NEXT_CAPITAL = 0.3;
const SHORT_WORD = 7;
const LONG_WORD_LETTER = 0.2;
const DIGIT = 1;
const ASCII_SYMBOL = 0.65;
const NEW_LINE = 1;
const INDENT = 0.7;

const WIDE_WEIGHTS = [
  { end: 0x3000, weight: 0.3 },
  { end: 0x3040, weight: 0.6 },
  { end: 0x3100, weight: 0.5 },
  { end: 0x3400, weight: 0.6 },
  { end: 0xa000, weight: 0.65 },
  { end: 0xd800, weight: 0.7 },
  { end: 0xe000, weight: 0.6 },
] as const;
const OTHER_WIDE = 0.6;

const ASCII_END = 0x80;
const TAB = 0x09;
const LINE_FEED = 0x0a;
const SPACE = 0x20;

type Previous = 'lower' | 'upper' | 'space' | 'other';

export function createTokenCounter(): (code: number) => number {
  let previous: Previous = 'other';
  let run = 0;

  const letter = (kind: 'lower' | 'upper'): number => {
    const inWord = previous === 'lower' || previous === 'upper';
    const starts = !inWord || (kind === 'upper' && previous === 'lower');
    previous = kind;
    run = starts ? 1 : run + 1;
    if (starts) return WORD_START;
    if (kind === 'upper') return NEXT_CAPITAL;
    return run > SHORT_WORD ? LONG_WORD_LETTER : 0;
  };
  const space = (): number => {
    run = previous === 'space' ? run + 1 : 1;
    previous = 'space';
    return run === 2 ? INDENT : 0;
  };

  return (code) => {
    if (isBetween(code, 'a', 'z')) return letter('lower');
    if (isBetween(code, 'A', 'Z')) return letter('upper');
    if (code === SPACE || code === TAB) return space();
    previous = 'other';
    if (code >= ASCII_END) return wideWeight(code);
    if (code === LINE_FEED) return NEW_LINE;
    if (isBetween(code, '0', '9')) return DIGIT;
    return code < SPACE ? 0 : ASCII_SYMBOL;
  };
}

function isBetween(code: number, first: string, last: string): boolean {
  return code >= first.charCodeAt(0) && code <= last.charCodeAt(0);
}

function wideWeight(code: number): number {
  return WIDE_WEIGHTS.find(({ end }) => code < end)?.weight ?? OTHER_WIDE;
}
