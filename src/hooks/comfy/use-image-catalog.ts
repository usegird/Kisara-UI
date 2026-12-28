import { useEffect } from 'react';
import { useShallow } from 'zustand/react/shallow';

import {
  catalogItems,
  catalogKeyOf,
  withInputs,
  type FinishedRun,
  type ImageCatalog,
} from '@/graph/image-catalog';
import { imageFileOfValue, type ImageItem } from '@/graph/image-options';
import { useHistoryCards } from '@/hooks/run/use-history-cards';
import { t } from '@/i18n';
import type { HistoryEntry } from '@/port/history';
import { ownHistoryEntries } from '@/queue/queue-tasks';
import { confirmOnServer, probeInputDates, verifyImage } from '@/store/kit/image-files-probe';
import { sessionOfFileName } from '@/store/slices/run-history-kit';
import { selectCatalog, useImageFilesStore } from '@/store/use-image-files-store';
import { useQueueStore } from '@/store/use-queue-store';
import { useSettingsStore } from '@/store/use-settings-store';
import { ownSessions, useTabsStore } from '@/store/use-tabs-store';

const NO_CATALOG: ImageCatalog = new Map();
const NO_HISTORY: readonly HistoryEntry[] = [];

interface ImageCatalogItems {
  readonly items: readonly ImageItem[];
  readonly checkPlace: (
    value: string,
  ) => Promise<
    { readonly ok: true; readonly value: string } | { readonly ok: false; readonly notice: string }
  > | null;
  readonly onImageError: (item: ImageItem) => void;
}

export function useImageCatalog(
  baseUrl: string,
  options: readonly unknown[] | null,
  active: boolean,
): ImageCatalogItems {
  const catalog = useImageFilesStore((state) =>
    active ? selectCatalog(state, baseUrl) : NO_CATALOG,
  );
  const history = useQueueStore((state) => (active ? state.history : NO_HISTORY));
  const sessions = useTabsStore(useShallow(ownSessions));
  const { cards } = useHistoryCards();
  const sortKey = useSettingsStore((state) => state.imageSortKey);

  useEffect(() => {
    if (!active || baseUrl.length === 0) return;
    const store = useImageFilesStore.of(baseUrl).getState();
    void store.load(baseUrl);
    if (options !== null) store.noteInputs(baseUrl, options);
    store.noteRuns(baseUrl, runsOf(ownHistoryEntries(history, sessions), cards));
  }, [active, baseUrl, options, history, sessions, cards]);

  useEffect(() => {
    if (!active || sortKey !== 'modified' || baseUrl.length === 0) return;
    const known = selectCatalog(useImageFilesStore.of(baseUrl).getState(), baseUrl);
    void probeInputDates(baseUrl, known);
  }, [active, sortKey, baseUrl, catalog]);

  return {
    items: catalogItems(options === null ? catalog : withInputs(catalog, options).catalog),
    checkPlace: (value) => {
      const file = imageFileOfValue(value);
      if (file?.type !== 'temp' || baseUrl.length === 0) return null;
      return confirmOnServer(baseUrl, file).then((ok) =>
        ok ? { ok, value } : { ok, notice: t('imagePicker.temp.gone') },
      );
    },
    onImageError: (item) => {
      const file = imageFileOfValue(item.value);
      const record = file === null ? undefined : catalog.get(catalogKeyOf(file));
      if (record !== undefined) void verifyImage(baseUrl, record);
    },
  };
}

function runsOf(
  history: readonly HistoryEntry[],
  cards: ReturnType<typeof useHistoryCards>['cards'],
): FinishedRun[] {
  return [
    ...history,
    ...cards.flatMap((card) =>
      card.runs.map((run) => ({ ...run, session: sessionOfFileName(card.key) })),
    ),
  ];
}
