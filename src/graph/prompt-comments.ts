const HASH = '#';
const ESCAPE = '\\';
const NEWLINE = '\n';
const BLANK = ' ';

export interface CommentRange {
  readonly start: number;
  readonly end: number;
}

export function commentRangesOf(text: string): CommentRange[] {
  const ranges: CommentRange[] = [];
  for (let at = 0; at < text.length; at++) {
    const char = text[at];
    if (char === ESCAPE) {
      at++;
    } else if (char === HASH) {
      const newline = text.indexOf(NEWLINE, at);
      const end = newline === -1 ? text.length : newline;
      ranges.push({ start: at, end });
      at = end;
    }
  }
  return ranges;
}

export function toBlankedComments(text: string, ranges: readonly CommentRange[]): string {
  let blanked = text;
  for (const { start, end } of ranges) {
    blanked = blanked.slice(0, start) + BLANK.repeat(end - start) + blanked.slice(end);
  }
  return blanked;
}
