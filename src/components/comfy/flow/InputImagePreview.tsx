import { useState } from 'react';

import { ImagePickerDialog } from '@/components/comfy/flow/dialogs/ImagePickerDialog';
import { uploadClassOf } from '@/components/comfy/flow/image-input';
import { DialogTrigger } from '@/components/ui/dialog';
import type { NodeRow as NodeRowData } from '@/graph/rows';
import { useImageUpload } from '@/hooks/comfy/use-image-upload';
import { useNearView } from '@/hooks/ui/use-near-view';
import { t } from '@/i18n';

interface InputImagePreviewProps {
  readonly row: NodeRowData;
  readonly value: string;
  readonly onPlace: ((value: string) => void) | undefined;
  readonly className?: string | undefined;
}

export function InputImagePreview({
  row,
  value,
  onPlace,
  className,
}: InputImagePreviewProps): React.ReactElement | null {
  const upload = useImageUpload(uploadClassOf(row.target));
  const { attachTarget, near } = useNearView();
  const [failed, setFailed] = useState<string | null>(null);
  const src = value.length > 0 ? upload.srcOf(value) : null;

  if (!near) return <span ref={attachTarget} className="block size-px" aria-hidden />;
  if (src === null || failed === value) return null;

  return (
    <div className={className}>
      <ImagePickerDialog
        subtitle={row.label}
        trigger={
          <DialogTrigger
            className="block w-full px-1 pb-1"
            aria-label={t('flow.widget.imagePreview', { name: row.label })}
            title={value}
          >
            <img
              className="max-h-64 w-full rounded object-contain"
              src={src}
              alt=""
              loading="lazy"
              draggable={false}
              onError={() => setFailed(value)}
            />
          </DialogTrigger>
        }
        value={value}
        options={row.options ?? []}
        upload={upload}
        onPlace={(next) => onPlace?.(next)}
      />
    </div>
  );
}
