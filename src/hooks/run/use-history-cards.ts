import { useMemo } from 'react';

import { searchTerms } from '@/lib/search-terms';
import { matchesRunHistory } from '@/queue/run-history-search';
import {
  buildHistoryCards,
  namesInRange,
  sessionLabel,
  sessionNames,
  sessionTitleOf,
  type HistoryCard,
  type NamedRunHistoryFile,
} from '@/queue/run-history-view';
import { useRunHistoryStore } from '@/store/use-run-history-store';

interface HistoryCards {
  readonly cards: readonly HistoryCard[];
  readonly names: readonly string[];
  readonly labels: readonly string[];
  readonly range: string | null;
  readonly rangeFrom: string | null;
  readonly rangeNames: readonly string[];
  readonly filtering: boolean;
}

export function useHistoryCards(): HistoryCards {
  const entries = useRunHistoryStore((state) => state.entries);
  const files = useRunHistoryStore((state) => state.files);
  const upTo = useRunHistoryStore((state) => state.upTo);
  const from = useRunHistoryStore((state) => state.from);
  const query = useRunHistoryStore((state) => state.query);
  const names = useMemo(() => sessionNames(entries), [entries]);
  const byName = new Map(entries.map((entry) => [entry.name, entry]));
  const labels = names.map((name) => {
    const entry = byName.get(name);
    return entry === undefined ? name : sessionLabel(entry);
  });
  const range = upTo !== null && names.includes(upTo) ? upTo : null;
  const rangeFrom = from !== null && names.includes(from) ? from : null;
  const rangeNames = useMemo(
    () => namesInRange(names, range, rangeFrom),
    [names, range, rangeFrom],
  );
  const terms = useMemo(() => searchTerms(query), [query]);
  const cards = useMemo(
    () =>
      buildHistoryCards(
        rangeNames.flatMap((name): NamedRunHistoryFile[] => {
          const file = files.get(name);
          if (file === undefined) return [];
          return matchesRunHistory(sessionTitleOf(name, file.name), file, terms)
            ? [[name, file]]
            : [];
        }),
      ),
    [rangeNames, files, terms],
  );

  return { cards, names, labels, range, rangeFrom, rangeNames, filtering: terms.length > 0 };
}
