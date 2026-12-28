import { useMemo, useRef, useState } from 'react';

import { carriesFiles, dropOverlay } from '@/components/shared/file-drop';
import {
  initialSelectionOf,
  NONE_IMAGE,
  selectedItemOf,
} from '@/components/shared/image-selection';
import { ImageDirectories } from '@/components/shared/ImageDirectories';
import { ImageGrid } from '@/components/shared/ImageGrid';
import { UploadButton } from '@/components/shared/ImageUploadButton';
import { useCheckedPlace, type CheckPlace } from '@/components/shared/use-checked-place';
import { useImageBrowse } from '@/components/shared/use-image-browse';
import { DialogFrame } from '@/components/ui/dialog';
import { PickerBand } from '@/components/ui/picker-band';
import {
  filterImageItems,
  inImageDirectory,
  localImagesFirst,
  type ImageItem,
} from '@/graph/image-options';
import type { UploadOutcome } from '@/hooks/comfy/use-image-upload';
import { orderedImageItems, useFrozenOrder } from '@/hooks/ui/use-frozen-order';
import { useIncrementalList } from '@/hooks/ui/use-incremental-list';
import { t } from '@/i18n';
import { CARD_LIST_STEP } from '@/store/settings-fields/card-size';
import { useSettingsStore } from '@/store/use-settings-store';

interface Notice {
  readonly text: string;
  readonly failed: boolean;
}

export interface ImagePickerCard {
  readonly notify: (text: string, failed: boolean) => void;
  readonly select: (value: string, notice: string | null) => void;
}

interface ImagePickerSelection {
  readonly item: ImageItem | null;
  readonly clear: () => void;
  readonly notify: (text: string, failed: boolean) => void;
}

export interface ImagePickerProps {
  readonly id: string;
  readonly title: string;
  readonly subtitle?: string | undefined;
  readonly trigger: React.ReactNode;
  readonly value: string;
  readonly items: readonly ImageItem[];
  readonly srcOf: (value: string) => string | null;
  readonly uploading: boolean;
  readonly uploadDisabled: boolean;
  readonly upload: (files: readonly File[]) => Promise<UploadOutcome>;
  readonly headerActions?: React.ReactNode;
  readonly bandActions?: (selection: ImagePickerSelection) => React.ReactNode;
  readonly onPlace: (value: string) => void;
  readonly noneLabel?: string | undefined;
  readonly cardActions?: ((item: ImageItem, card: ImagePickerCard) => React.ReactNode) | undefined;
  readonly onOpen?: (() => void) | undefined;
  readonly checkPlace?: CheckPlace | undefined;
  readonly browse?:
    | {
        readonly paneId: string;
        readonly onImageError?: ((item: ImageItem) => void) | undefined;
      }
    | undefined;
  readonly onRename?: ((item: ImageItem, name: string) => boolean) | undefined;
}

export function ImagePicker({
  id,
  title,
  subtitle,
  trigger,
  value,
  items,
  srcOf,
  uploading,
  uploadDisabled,
  upload,
  headerActions,
  bandActions,
  onPlace,
  noneLabel,
  cardActions,
  onRename,
  onOpen,
  checkPlace,
  browse,
}: ImagePickerProps): React.ReactElement {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [revealed, setReveal] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [dropping, setDropping] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const ascending = useSettingsStore((state) => state.imageSortAscending);
  const { overlay, attachFrame, ...view } = useImageBrowse(browse?.paneId);
  const sort = { key: view.sortKey, ascending };
  const frozen = useFrozenOrder(items, sort, onRename !== undefined);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    setNotice(null);
    setDropping(false);
    setReveal(null);
    if (open) {
      setSelected(initialSelectionOf(value, noneLabel));
      frozen.reset();
    }
  }

  const height = useSettingsStore((state) => state.modelCardHeight);
  const setAscending = useSettingsStore((state) => state.setImageSortAscending);
  const none = useMemo(
    (): ImageItem | null =>
      noneLabel === undefined ? null : { value: NONE_IMAGE, path: noneLabel, label: noneLabel },
    [noneLabel],
  );
  const visible = useMemo(
    () => [
      ...(none === null ? [] : [none]),
      ...localImagesFirst(
        filterImageItems(
          inImageDirectory(
            orderedImageItems(items, { key: view.sortKey, ascending }, frozen.order),
            view.directory,
          ),
          query,
        ),
      ),
    ],
    [none, items, view.sortKey, ascending, view.directory, query, frozen.order],
  );
  const selectedItem = useMemo(
    () => selectedItemOf(selected, none, items),
    [items, none, selected],
  );
  const { count, done, sentinelRef } = useIncrementalList(
    visible.length,
    CARD_LIST_STEP,
    `${query} ${view.sortKey} ${String(ascending)} ${view.directory}`,
  );
  const revealIndex = revealed === null ? -1 : visible.findIndex((item) => item.value === revealed);
  const shown = Math.max(count, revealIndex + 1);

  const checked = useCheckedPlace({
    onPlace,
    close: () => setOpen(false),
    checkPlace,
    refuse: (text) => setNotice({ text, failed: true }),
  });
  const place = (picked: string): void => {
    checked.place(picked === NONE_IMAGE ? '' : picked);
  };

  const sendFiles = (files: readonly File[]): void => {
    if (files.length === 0 || uploading) return;
    setNotice(null);
    void upload(files).then((outcome: UploadOutcome) => {
      if (!outcome.ok) {
        setNotice({ text: outcome.notice, failed: true });
        return;
      }
      reveal(outcome.value, outcome.notice);
    });
  };

  const reveal = (picked: string, text: string | null): void => {
    setSelected(picked);
    setReveal(picked);
    view.selectDirectory('', false);
    setNotice(text === null ? null : { text, failed: false });
  };

  return (
    <DialogFrame
      id={id}
      movable
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) onOpen?.();
        else checked.cancel();
      }}
      size="xl"
      trigger={trigger}
      title={title}
      subtitle={subtitle}
      actions={headerActions}
    >
      <div
        ref={attachFrame}
        className="relative flex min-h-0 flex-1 flex-col"
        onPointerDown={view.onPointerDown}
        onKeyDownCapture={(event) => {
          const closingCard = event.key === 'Escape' && selected !== null;
          if (!view.closeOnKey(event.key)) {
            if (!closingCard) return;
            if (event.target instanceof Element && event.target.closest('[data-card-rename]')) {
              return;
            }
            setSelected(null);
          }
          event.preventDefault();
          event.stopPropagation();
        }}
        onDragOver={(event) => {
          if (!carriesFiles(event)) return;
          event.preventDefault();
          event.dataTransfer.dropEffect = 'copy';
          setDropping(true);
        }}
        onDragLeave={(event) => {
          const next = event.relatedTarget;
          if (next instanceof Node && event.currentTarget.contains(next)) return;
          setDropping(false);
        }}
        onDrop={(event) => {
          if (!carriesFiles(event)) return;
          event.preventDefault();
          setDropping(false);
          sendFiles([...event.dataTransfer.files]);
        }}
      >
        <PickerBand
          decideToolbar={t('imagePicker.decide.toolbar')}
          decideLabel={t('imagePicker.decide.label')}
          decideTitle={
            selectedItem === null
              ? t('modelPicker.nothingSelected')
              : t('modelPicker.decide.title', { name: selectedItem.label })
          }
          decideDisabled={selectedItem === null}
          decideIcon="set"
          onDecide={() => {
            if (selectedItem !== null) place(selectedItem.value);
          }}
          actions={
            <>
              <UploadButton
                uploading={uploading}
                disabled={uploadDisabled}
                fileInput={fileInput}
                onFiles={sendFiles}
              />
              {bandActions?.({
                item: selectedItem,
                clear: () => setSelected(null),
                notify: (text, failed) => setNotice({ text, failed }),
              })}
            </>
          }
          filterToolbar={t('imagePicker.filter.toolbar')}
          filterLabel={t('imagePicker.filter.label')}
          query={query}
          onQuery={setQuery}
          sortOptions={view.sortOptions}
          sortKey={view.sortKey}
          ascending={ascending}
          onSort={(key, next) => {
            view.setSortKey(key);
            setAscending(next);
          }}
          directory={view.band.directory}
          leadWidth={view.band.leadWidth}
          height={height}
          notice={notice}
        />

        <div className="relative flex min-h-0 flex-1">
          <ImageDirectories items={items} browse={view} overlay={overlay} />
          <ImageGrid
            onImageError={browse?.onImageError}
            srcOf={srcOf}
            visible={visible}
            count={shown}
            done={done || shown >= visible.length}
            attachSentinel={sentinelRef}
            height={height}
            value={value === '' ? NONE_IMAGE : value}
            selected={selected}
            reveal={revealed}
            onSelect={(item) => setSelected(item.value === selected ? null : item.value)}
            onClear={() => setSelected(null)}
            onPlace={(item) => place(item.value)}
            cardActions={
              cardActions === undefined
                ? undefined
                : (item) =>
                    item.value === NONE_IMAGE
                      ? null
                      : cardActions(item, {
                          notify: (text, failed) => setNotice({ text, failed }),
                          select: reveal,
                        })
            }
            onRename={onRename}
            canRename={(item) => item.value !== NONE_IMAGE && item.remote !== true}
          />
        </div>
        {dropping ? <div className={dropOverlay()}>{t('imagePicker.upload.drop')}</div> : null}
      </div>
    </DialogFrame>
  );
}
