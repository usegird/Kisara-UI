import { Smile, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';

import { AvatarExpressionDialog } from '@/components/llm/dialogs/AvatarExpressionDialog';
import { useAvatarImages } from '@/components/llm/dialogs/use-avatar-images';
import { cardIcon } from '@/components/shared/card-icon';
import { NONE_IMAGE } from '@/components/shared/image-selection';
import { ImagePicker } from '@/components/shared/ImagePicker';
import { ImageRefreshButton } from '@/components/shared/ImageRefreshButton';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { DIALOG_ICON_CLASS } from '@/components/ui/dialog';
import type { ImageItem } from '@/graph/image-options';
import { t } from '@/i18n';
import { cn } from '@/lib/utils';
import { useAvatarExpressionsStore } from '@/store/use-avatar-expressions-store';
import { useAvatarsStore } from '@/store/use-avatars-store';

export interface AvatarPickerDialogProps {
  readonly trigger: React.ReactNode;
  readonly value: string;
  readonly onPlace: (avatarId: string | null) => void;
}

export function AvatarPickerDialog({
  trigger,
  value,
  onPlace,
}: AvatarPickerDialogProps): React.ReactElement {
  const [opened, setOpened] = useState(false);
  const images = useAvatarImages(opened);
  const [editing, setEditing] = useState<string | null>(null);
  const [removing, setRemoving] = useState<{
    readonly id: string;
    readonly name: string;
    readonly clear: () => void;
  } | null>(null);

  return (
    <>
      <ImagePicker
        id="avatar-picker"
        title={t('llm.avatarPicker.title')}
        trigger={trigger}
        value={value}
        items={images.items}
        srcOf={images.srcOf}
        uploading={images.busy}
        uploadDisabled={false}
        upload={images.upload}
        onOpen={() => setOpened(true)}
        checkPlace={images.checkPlace}
        browse={{ paneId: 'avatar-picker', onImageError: images.onImageError }}
        headerActions={
          <ImageRefreshButton
            title={t('llm.avatarPicker.refresh')}
            loading={images.refresh.loading}
            disabled={images.refresh.disabled}
            onRefresh={images.refresh.run}
          />
        }
        bandActions={({ item, clear }) => (
          <button
            type="button"
            className={cn(DIALOG_ICON_CLASS, 'shrink-0')}
            aria-label={t('llm.avatarPicker.delete')}
            title={t('llm.avatarPicker.delete')}
            disabled={!isAvatar(item)}
            onClick={() => {
              if (!isAvatar(item)) return;
              setRemoving({ id: item.value, name: item.label, clear });
            }}
          >
            <Trash2 className="size-4" aria-hidden />
          </button>
        )}
        cardActions={(item) =>
          isAvatar(item) ? (
            <ExpressionCorner
              avatarId={item.value}
              name={item.label}
              onOpen={() => setEditing(item.value)}
            />
          ) : null
        }
        onRename={(item, name) => useAvatarsStore.getState().rename(item.value, name)}
        noneLabel={t('llm.avatarPicker.none')}
        onPlace={(picked) => onPlace(picked === '' ? null : picked)}
      />
      <ConfirmDialog
        open={removing !== null}
        title={t('llm.avatarPicker.deleteTitle')}
        description={t('llm.avatarPicker.deleteMessage', { name: removing?.name ?? '' })}
        confirmLabel={t('common.deleteConfirm')}
        onConfirm={() => {
          if (removing === null) return;
          useAvatarsStore.getState().remove(removing.id);
          removing.clear();
          setRemoving(null);
        }}
        onCancel={() => setRemoving(null)}
      />
      {editing === null ? null : (
        <AvatarExpressionDialog avatarId={editing} onClose={() => setEditing(null)} />
      )}
    </>
  );
}

function isAvatar(item: ImageItem | null): item is ImageItem {
  return item !== null && item.value !== NONE_IMAGE && item.remote !== true;
}

function ExpressionCorner({
  avatarId,
  name,
  onOpen,
}: {
  readonly avatarId: string;
  readonly name: string;
  readonly onOpen: () => void;
}): React.ReactElement {
  const has = useAvatarExpressionsStore((state) => state.marks[avatarId]?.has ?? false);
  const hash = useAvatarsStore((state) => state.avatars[avatarId]?.hash);
  useEffect(() => {
    if (hash !== undefined) useAvatarExpressionsStore.getState().ensureMark(avatarId);
  }, [avatarId, hash]);
  return (
    <button
      type="button"
      className={cardIcon({ shown: has ? 'always' : 'hover' })}
      aria-label={t('llm.expression.openFor', { name })}
      title={t('llm.expression.open')}
      onClick={onOpen}
    >
      <Smile className="size-4" aria-hidden />
    </button>
  );
}
