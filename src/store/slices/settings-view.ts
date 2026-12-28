import type { StateCreator } from 'zustand';

import { normalizeModelSort } from '@/graph/model-files';
import { moveFloating } from '@/lib/floating-position';
import { resizeColumn } from '@/store/settings-fields/column-widths';
import { stepZoom, ZOOM_DEFAULT } from '@/store/settings-fields/column-zoom';
import { normalizingSetterOf, setterOf } from '@/store/settings-fields/settings-table';
import { normalizeViewerGrid } from '@/store/settings-fields/viewer-grid';
import type { SettingsState } from '@/store/use-settings-store';

type SettingsViewActions = Pick<
  SettingsState,
  | 'setShowControlNodes'
  | 'setShowUnlinkedNodes'
  | 'setShowPassedLines'
  | 'setImageSortKey'
  | 'setOutputSaveFormat'
  | 'setTheme'
  | 'setAnnouncementReadId'
  | 'setModelCardHeight'
  | 'setModelSort'
  | 'setImageSortAscending'
  | 'setLoraCopyFormat'
  | 'setTagSourceOn'
  | 'setRecordRunHistory'
  | 'setRunHistoryLimit'
  | 'moveControl'
  | 'setViewerGrid'
  | 'setSlideshowSeconds'
  | 'resizeColumn'
  | 'stepColumnZoom'
  | 'resetColumnZoom'
  | 'stepNarrowZoom'
  | 'resetNarrowZoom'
>;

export const createSettingsViewSlice: StateCreator<
  SettingsState,
  [['zustand/persist', unknown]],
  [],
  SettingsViewActions
> = (set) => ({
  setShowControlNodes: setterOf(set, 'showControlNodes'),
  setShowUnlinkedNodes: setterOf(set, 'showUnlinkedNodes'),
  setShowPassedLines: setterOf(set, 'showPassedLines'),
  setImageSortKey: setterOf(set, 'imageSortKey'),
  setOutputSaveFormat: setterOf(set, 'outputSaveFormat'),
  setTheme: setterOf(set, 'theme'),
  setAnnouncementReadId: setterOf(set, 'announcementReadId'),
  setModelCardHeight: normalizingSetterOf(set, 'modelCardHeight'),
  setModelSort: (patch) =>
    set((state) => ({ modelSort: normalizeModelSort({ ...state.modelSort, ...patch }) })),
  setImageSortAscending: setterOf(set, 'imageSortAscending'),
  setLoraCopyFormat: setterOf(set, 'loraCopyFormat'),
  setTagSourceOn: (key, on) =>
    set((state) => {
      if (state.tagSourcesOff.includes(key) !== on) return state;
      return {
        tagSourcesOff: on
          ? state.tagSourcesOff.filter((item) => item !== key)
          : [...state.tagSourcesOff, key],
      };
    }),
  setRecordRunHistory: setterOf(set, 'recordRunHistory'),
  setRunHistoryLimit: normalizingSetterOf(set, 'runHistoryLimit'),
  moveControl: (from, dx, dy) => set({ controlPosition: moveFloating(from, dx, dy) }),
  setViewerGrid: (patch) =>
    set((state) => ({ viewerGrid: normalizeViewerGrid({ ...state.viewerGrid, ...patch }) })),
  setSlideshowSeconds: normalizingSetterOf(set, 'slideshowSeconds'),
  resizeColumn: (column, delta) =>
    set((state) => ({
      columnWidths: {
        ...state.columnWidths,
        [column]: resizeColumn(column, state.columnWidths[column], delta),
      },
    })),
  stepColumnZoom: (column, direction) =>
    set((state) => ({
      columnZooms: {
        ...state.columnZooms,
        [column]: stepZoom(state.columnZooms[column], direction),
      },
    })),
  resetColumnZoom: (column) =>
    set((state) => ({ columnZooms: { ...state.columnZooms, [column]: ZOOM_DEFAULT } })),
  stepNarrowZoom: (direction) =>
    set((state) => ({ narrowZoom: stepZoom(state.narrowZoom, direction) })),
  resetNarrowZoom: () => set({ narrowZoom: ZOOM_DEFAULT }),
});
