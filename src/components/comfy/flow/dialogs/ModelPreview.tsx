import { cva } from 'class-variance-authority';
import { useState } from 'react';

import type { ModelItem } from '@/graph/model-files';
import { useComfySrc } from '@/hooks/comfy/use-comfy-src';
import { usePreviewSlot } from '@/hooks/ui/use-preview-slot';
import { t } from '@/i18n';
import { comfyPort } from '@/store/ports/comfy-port';

const image = cva('bg-muted rounded-md object-contain', {
  variants: {
    layout: {
      stack: 'mb-3 max-h-48 w-full',
      wide: 'float-left mr-3 mb-2 h-full w-auto max-w-1/2',
    },
  },
});

export interface ModelPreviewProps {
  readonly item: ModelItem;
  readonly folder: string;
  readonly baseUrl: string;
  readonly layout: 'stack' | 'wide';
}

export function ModelPreview({
  item,
  folder,
  baseUrl,
  layout,
}: ModelPreviewProps): React.ReactElement | null {
  const [failed, setFailed] = useState(false);
  const src = useComfySrc(() => comfyPort().models.previewSrc(baseUrl, folder, item.file));
  const slot = usePreviewSlot(src);

  if (src === null || failed || !slot.granted) return null;
  return (
    <img
      src={src}
      alt={t('modelPicker.info.preview', { name: item.label })}
      decoding="async"
      draggable={false}
      className={image({ layout })}
      onLoad={slot.release}
      onError={() => {
        slot.release();
        setFailed(true);
      }}
    />
  );
}
