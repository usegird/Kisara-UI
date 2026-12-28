import type { RunHistoryFile } from '@/port/run-history';

const searchTexts = new WeakMap<RunHistoryFile, string>();

export function matchesRunHistory(
  title: string,
  file: RunHistoryFile,
  terms: readonly string[],
): boolean {
  if (terms.length === 0) return true;
  const lowered = title.toLowerCase();
  const text = searchTextOf(file);
  return terms.some((term) => lowered.includes(term) || text.includes(term));
}

function searchTextOf(file: RunHistoryFile): string {
  const kept = searchTexts.get(file);
  if (kept !== undefined) return kept;
  const values: unknown[] = [
    ...Object.values(file.workflows).flatMap(({ name, model, lora, other }) => [
      name,
      ...model,
      ...lora,
      ...other,
    ]),
    ...Object.values(file.prompts).flat(),
    ...file.runs.flatMap((run) => run.seeds),
  ];
  const text = values
    .filter((value) => typeof value === 'string' || typeof value === 'number')
    .join('\n')
    .toLowerCase();
  searchTexts.set(file, text);
  return text;
}
