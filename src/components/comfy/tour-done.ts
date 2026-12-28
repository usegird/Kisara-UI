import { normalizeModelName } from '@/graph/model-files';
import { resolveWidgetValues } from '@/graph/widgets';
import { findTourTarget } from '@/lib/tour-target';
import { useDefinitionsStore } from '@/store/use-definitions-store';
import { useGraphStore } from '@/store/use-graph-store';
import { modelIndexes, useModelFilesStore } from '@/store/use-model-files-store';
import { useRunReportStore } from '@/store/use-run-report-store';
import { useSettingsStore } from '@/store/use-settings-store';
import { selectActiveComfyUrl, useTabsStore } from '@/store/use-tabs-store';
import type { TourDone, TourWatch } from '@/store/use-tour-store';

export function doneWhenShown(name: string): TourDone {
  return { start: () => () => findTourTarget(name) !== null };
}

export function doneWhenGone(name: string): TourDone {
  return { start: () => () => findTourTarget(name) === null };
}

export function doneWhenAll(...conditions: readonly TourDone[]): TourDone {
  return {
    start: (context) => {
      const checks = conditions.map((condition) => condition.start(context));
      return () => checks.every((check) => check());
    },
    watch: conditions.flatMap((condition) => condition.watch ?? []),
  };
}

export function doneWhenTabSubmitted(tabKey: string): TourDone {
  return {
    start: (context) => {
      const tabId = context.tabOf(tabKey);
      const reportOf = (): unknown =>
        tabId === undefined ? undefined : useRunReportStore.getState().reports[tabId];
      const before = reportOf();
      return () => {
        const now = reportOf();
        return now !== undefined && now !== before;
      };
    },
    watch: [useRunReportStore],
  };
}

export function doneWhenModelAvailable(nodeId: number, widgetName: string): TourDone {
  return {
    start: () => () => {
      const value = widgetValueOf(nodeId, widgetName);
      if (typeof value !== 'string' || value.length === 0) return false;
      const name = normalizeModelName(value);
      const indexes = modelIndexes(useModelFilesStore.of(shownComfyUrl()).getState().folders);
      return [...indexes.values()].some((index) => index.has(name));
    },
    watch: [useGraphStore, shownTarget(useModelFilesStore), shownTarget(useDefinitionsStore)],
  };
}

function widgetValueOf(nodeId: number, widgetName: string): unknown {
  const node = useGraphStore.getState().workflow?.nodes.find((entry) => entry.id === nodeId);
  if (node === undefined) return undefined;
  const { definitions } = useDefinitionsStore.of(shownComfyUrl()).getState();
  const definition = definitions.get(node.type);
  if (definition === undefined) return undefined;
  const resolved = resolveWidgetValues(node, definition);
  return resolved.ok ? resolved.byWidget.get(widgetName) : undefined;
}

export function doneWhenViewerColumns(atLeast: number): TourDone {
  return {
    start: () => () => useSettingsStore.getState().viewerGrid.cols >= atLeast,
    watch: [useSettingsStore],
  };
}

function shownComfyUrl(): string {
  return selectActiveComfyUrl(useTabsStore.getState());
}

function shownTarget(scoped: { readonly of: (url: string) => TourWatch }): TourWatch {
  return { subscribe: (listener) => scoped.of(shownComfyUrl()).subscribe(listener) };
}
