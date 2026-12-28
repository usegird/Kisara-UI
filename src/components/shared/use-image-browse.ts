import { CalendarClock, CaseSensitive } from 'lucide-react';
import { useState } from 'react';

import { usePaneSize } from '@/components/ui/side-pane';
import type { SortOption } from '@/components/ui/sort-buttons';
import type { ImageSortKey } from '@/graph/image-options';
import { useTemporaryPane, type TemporaryPane } from '@/hooks/ui/use-temporary-pane';
import { t } from '@/i18n';
import { useSettingsStore } from '@/store/use-settings-store';

const PIN_FROM_WIDTH = 800;

export interface ImageBrowse {
  readonly enabled: boolean;
  readonly sortKey: ImageSortKey;
  readonly sortOptions: readonly SortOption<ImageSortKey>[];
  readonly setSortKey: (key: ImageSortKey) => void;
  readonly directory: string;
  readonly selectDirectory: (directory: string, temporary: boolean) => void;
  readonly pinned: boolean;
  readonly shown: boolean;
  readonly overlay: TemporaryPane['overlay'];
  readonly paneKey: string;
  readonly width: number;
  readonly band: {
    readonly directory:
      { readonly state: TemporaryPane['state']; readonly onToggle: () => void } | undefined;
    readonly leadWidth: number | undefined;
  };
  readonly attachFrame: TemporaryPane['attachFrame'] | undefined;
  readonly onPointerDown: (event: React.PointerEvent) => void;
  readonly closeOnKey: (key: string) => boolean;
}

export function useImageBrowse(paneId: string | undefined): ImageBrowse {
  const enabled = paneId !== undefined;
  const stored = useSettingsStore((state) => state.imageSortKey);
  const setSortKey = useSettingsStore((state) => state.setImageSortKey);
  const pane = useTemporaryPane(`${paneId ?? 'image-picker'}:directory`, PIN_FROM_WIDTH);
  const paneKey = `${paneId ?? 'image-picker'}:left`;
  const width = usePaneSize(paneKey);
  const [directory, setDirectory] = useState('');

  const selectDirectory = (next: string, temporary: boolean): void => {
    setDirectory(next);
    if (temporary) pane.hide();
  };

  return {
    enabled,
    sortKey: enabled ? stored : 'name',
    sortOptions: [
      { key: 'name', label: t('modelPicker.sort.name'), Icon: CaseSensitive },
      ...(enabled
        ? [{ key: 'modified' as const, label: t('modelPicker.sort.modified'), Icon: CalendarClock }]
        : []),
    ],
    setSortKey,
    directory: enabled ? directory : '',
    selectDirectory,
    pinned: pane.pinned,
    shown: pane.shown,
    overlay: pane.overlay,
    paneKey,
    width,
    band: {
      directory: enabled ? { state: pane.state, onToggle: pane.cycle } : undefined,
      leadWidth: enabled && pane.pinned ? width + 1 : undefined,
    },
    attachFrame: enabled ? pane.attachFrame : undefined,
    onPointerDown: (event) => {
      if (pane.closesOnPointer(event.target)) pane.hide();
    },
    closeOnKey: (key) => {
      if (!pane.closesOnKey(key)) return false;
      pane.hide();
      return true;
    },
  };
}
