export function steadyItems<T>(before: readonly T[], after: readonly T[]): ReadonlySet<T> {
  if (before.length === after.length && before.every((item, index) => item === after[index])) {
    return new Set(before);
  }
  const at = new Map(before.map((item, index) => [item, index]));
  const items = after.filter((item) => at.has(item));
  const places = items.map((item) => at.get(item) ?? 0);
  const tails: number[] = [];
  const previous: number[] = [];
  places.forEach((place, index) => {
    let low = 0;
    let high = tails.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if ((places[tails[middle] ?? 0] ?? 0) < place) low = middle + 1;
      else high = middle;
    }
    previous.push(low > 0 ? (tails[low - 1] ?? -1) : -1);
    tails[low] = index;
  });
  const kept = new Set<T>();
  for (let index = tails.at(-1) ?? -1; index >= 0; index = previous[index] ?? -1) {
    const item = items[index];
    if (item !== undefined) kept.add(item);
  }
  return kept;
}
