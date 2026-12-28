import type { StoreApi } from 'zustand';

import {
  heapUsage,
  recordStat,
  resetStats,
  statsSnapshot,
  watchLongFrames,
  type HeapUsage,
} from '@/lib/perf-stats';
import { useAppValuesStore } from '@/store/use-app-values-store';
import { useConnectionStore } from '@/store/use-connection-store';
import { useDefinitionsStore } from '@/store/use-definitions-store';
import { useDialogStore } from '@/store/use-dialog-store';
import { useExecutionStore } from '@/store/use-execution-store';
import { useFaultStore } from '@/store/use-fault-store';
import { useGraphStore } from '@/store/use-graph-store';
import { useModelFilesStore } from '@/store/use-model-files-store';
import { useOutputImagesStore } from '@/store/use-output-images-store';
import { useQueueStore } from '@/store/use-queue-store';
import { useRepeatStore } from '@/store/use-repeat-store';
import { useRunReportStore } from '@/store/use-run-report-store';
import { useSettingsStore } from '@/store/use-settings-store';
import { useSidePanelStore } from '@/store/use-side-panel-store';
import { useStylesStore } from '@/store/use-styles-store';
import { useTabsStore } from '@/store/use-tabs-store';
import { useTagsStore } from '@/store/use-tags-store';
import { useTaskDetailStore } from '@/store/use-task-detail-store';
import { useTaskLogStore } from '@/store/use-task-log-store';
import { useViewerStore } from '@/store/use-viewer-store';
import { useWildcardsStore } from '@/store/use-wildcards-store';

const STORES: Readonly<Record<string, StoreApi<unknown>>> = {
  'app-values': useAppValuesStore,
  dialog: useDialogStore,
  fault: useFaultStore,
  graph: useGraphStore,
  'output-images': useOutputImagesStore,
  repeat: useRepeatStore,
  'run-report': useRunReportStore,
  settings: useSettingsStore,
  'side-panel': useSidePanelStore,
  tabs: useTabsStore,
  'task-detail': useTaskDetailStore,
  viewer: useViewerStore,
};

interface EachTarget {
  readonly onEach: (
    setup: (store: { readonly subscribe: (listener: () => void) => () => void }) => void,
  ) => void;
}

const TARGET_STORES: Readonly<Record<string, EachTarget>> = {
  connection: useConnectionStore,
  definitions: useDefinitionsStore,
  execution: useExecutionStore,
  'model-files': useModelFilesStore,
  queue: useQueueStore,
  styles: useStylesStore,
  tags: useTagsStore,
  'task-log': useTaskLogStore,
  wildcards: useWildcardsStore,
};

interface PerfStatsConsole {
  readonly reset: () => void;
  readonly snapshot: typeof statsSnapshot;
  readonly table: () => void;
  readonly heap: () => HeapUsage | null;
}

function countsOnly(): Record<string, number> {
  return Object.fromEntries(
    Object.entries(statsSnapshot()).map(([name, stat]) => [name, stat.count]),
  );
}

export function installPerfStats(profiling: boolean): void {
  for (const [name, store] of Object.entries(STORES)) {
    store.subscribe(() => recordStat(`store:${name}`));
  }
  for (const [name, scoped] of Object.entries(TARGET_STORES)) {
    scoped.onEach((store) => store.subscribe(() => recordStat(`store:${name}`)));
  }
  watchLongFrames();

  const api: PerfStatsConsole = {
    reset: resetStats,
    snapshot: statsSnapshot,
    table: () => console.table(profiling ? statsSnapshot() : countsOnly()),
    heap: () => (profiling ? heapUsage() : null),
  };
  Object.assign(globalThis, { kisaraStats: api });
}
