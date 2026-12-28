export interface ChangedLines {
  readonly from: string;
  readonly to: string;
}

export function changedLinesOf(from: string, to: string): ChangedLines {
  const before = from.split('\n');
  const after = to.split('\n');
  if (before.length === 1 && after.length === 1) return { from, to };
  const shorter = Math.min(before.length, after.length);
  let head = 0;
  while (head < shorter && before[head] === after[head]) head += 1;
  let tail = 0;
  while (tail < shorter - head && before.at(-1 - tail) === after.at(-1 - tail)) tail += 1;
  return {
    from: before.slice(head, before.length - tail).join('\n'),
    to: after.slice(head, after.length - tail).join('\n'),
  };
}
