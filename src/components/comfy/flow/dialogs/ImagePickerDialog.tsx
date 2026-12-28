import { FolderInput } from 'lucide-react';
import { useState } from 'react';

import { cardIcon } from '@/components/shared/card-icon';
import { ImagePicker, type ImagePickerCard } from '@/components/shared/ImagePicker';
import { ImageRefreshButton } from '@/components/shared/ImageRefreshButton';
import { imageFileOfValue, type ImageItem } from '@/graph/image-options';
import { useImageCatalog } from '@/hooks/comfy/use-image-catalog';
import type { ImageUpload } from '@/hooks/comfy/use-image-upload';
import { t } from '@/i18n';
import { guardPress } from '@/lib/press-guard';

export interface ImagePickerDialogProps {
  readonly subtitle: string;
  readonly trigger: React.ReactNode;
  readonly value: string;
  readonly options: readonly unknown[];
  readonly upload: ImageUpload;
  readonly onPlace: (value: string) => void;
}

export function ImagePickerDialog({
  subtitle,
  trigger,
  value,
  options,
  upload,
  onPlace,
}: ImagePickerDialogProps): React.ReactElement {
  const [opened, setOpened] = useState(false);
  const catalog = useImageCatalog(upload.baseUrl, options, opened);

  return (
    <ImagePicker
      id="image-picker"
      title={t('imagePicker.title')}
      subtitle={subtitle}
      trigger={trigger}
      value={value}
      items={catalog.items}
      srcOf={upload.srcOf}
      uploading={upload.uploading}
      uploadDisabled={upload.baseUrl.length === 0}
      upload={upload.upload}
      onOpen={() => setOpened(true)}
      checkPlace={catalog.checkPlace}
      browse={{ paneId: 'image-picker', onImageError: catalog.onImageError }}
      headerActions={
        <ImageRefreshButton
          title={t('imagePicker.refresh.title')}
          loading={upload.reloading}
          disabled={upload.baseUrl.length === 0}
          onRefresh={upload.reload}
        />
      }
      cardActions={(item, card) => <SaveToInputButton item={item} upload={upload} card={card} />}
      onPlace={onPlace}
    />
  );
}

function SaveToInputButton({
  item,
  upload,
  card,
}: {
  readonly item: ImageItem;
  readonly upload: ImageUpload;
  readonly card: ImagePickerCard;
}): React.ReactElement | null {
  if (imageFileOfValue(item.value)?.type !== 'temp') return null;
  const onSave = (): void => {
    void upload.saveToInput(item.value).then((outcome) => {
      if (outcome.ok) card.select(outcome.value, outcome.notice);
      else card.notify(outcome.notice, true);
    });
  };
  return (
    <button
      type="button"
      className={cardIcon({ shown: 'always', tone: 'save' })}
      aria-label={t('imagePicker.temp.saveLabel', { name: item.label })}
      title={t('imagePicker.temp.saveTitle')}
      disabled={upload.uploading || upload.baseUrl.length === 0}
      onClick={guardPress('image-save-to-input', onSave)}
    >
      <FolderInput className="size-4" aria-hidden />
    </button>
  );
}
