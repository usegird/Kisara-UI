import { cva } from 'class-variance-authority';
import { useState } from 'react';

import { t } from '@/i18n';

const slideImage = cva('', {
  variants: {
    actualSize: {
      true: 'm-auto max-w-none',
      false: 'block h-auto max-h-[100cqh] w-full object-contain',
    },
  },
});

export function SlideImage({
  src,
  name,
  actualSize,
}: {
  readonly src: string | null;
  readonly name: string;
  readonly actualSize: boolean;
}): React.ReactElement {
  return (
    <img
      src={src ?? undefined}
      alt={name}
      decoding="sync"
      draggable={false}
      className={slideImage({ actualSize })}
    />
  );
}

export function SlideVideo({
  url,
  name,
}: {
  readonly url: string | null;
  readonly name: string;
}): React.ReactElement {
  const [gone, setGone] = useState(false);
  if (url === null || gone) {
    return (
      <p className="text-muted-foreground text-sm">{t('queue.viewer.imageMissing', { name })}</p>
    );
  }
  return (
    <video
      className="m-auto max-h-full max-w-full"
      src={url}
      aria-label={name}
      controls
      autoPlay
      loop
      muted
      playsInline
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => event.stopPropagation()}
      onError={() => setGone(true)}
    />
  );
}
