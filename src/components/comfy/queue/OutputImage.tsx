import { Play } from 'lucide-react';
import { useState } from 'react';

import { useComfySrc } from '@/hooks/comfy/use-comfy-src';
import { useOutputSrc } from '@/hooks/run/use-output-src';
import { useNearView } from '@/hooks/ui/use-near-view';
import { t } from '@/i18n';
import { isVideoFile } from '@/lib/media-file';
import type { OutputFileRef } from '@/port/files';
import { outputViewUrl } from '@/store/use-output-images-store';

const FIRST_FRAME = '#t=0.1';

export interface OutputImageProps {
  readonly file: OutputFileRef;
  readonly baseUrl: string;
  readonly className?: string | undefined;
  readonly fallback?: React.ReactNode;
  readonly order?: number | undefined;
  readonly until?: number | undefined;
  readonly playable?: boolean | undefined;
  readonly onMediaSize?: ((width: number, height: number) => void) | undefined;
  readonly onGone?: (() => void) | undefined;
}

export function OutputImage(props: OutputImageProps): React.ReactElement | null {
  return isVideoFile(props.file.filename) ? (
    <OutputVideo {...props} />
  ) : (
    <OutputPicture {...props} />
  );
}

function OutputPicture({
  file,
  baseUrl,
  className,
  fallback = null,
  order,
  until,
  onMediaSize,
  onGone,
}: OutputImageProps): React.ReactElement | null {
  const { attachTarget, near } = useNearView();
  const src = useOutputSrc(baseUrl, file, { order, until, enabled: near });
  const [gone, setGone] = useState(false);
  const onError = (): void => {
    setGone(true);
    onGone?.();
  };

  if (!near) return <span ref={attachTarget} className="block size-px" aria-hidden />;
  if (gone || src === false) return <>{fallback}</>;
  if (src === null) return null;

  return (
    <img
      className={className}
      src={src}
      alt={file.filename}
      loading="lazy"
      onLoad={(event) =>
        onMediaSize?.(event.currentTarget.naturalWidth, event.currentTarget.naturalHeight)
      }
      onError={onError}
    />
  );
}

function OutputVideo({
  file,
  baseUrl,
  className,
  fallback = null,
  playable = false,
  onMediaSize,
  onGone,
}: OutputImageProps): React.ReactElement | null {
  const { attachTarget, near } = useNearView();
  const [gone, setGone] = useState(false);
  const [playing, setPlaying] = useState(false);
  const onError = (): void => {
    setGone(true);
    onGone?.();
  };
  const address = outputViewUrl(baseUrl, file);
  const url = useComfySrc(() => address);
  const onMetadata = (event: React.SyntheticEvent<HTMLVideoElement>): void => {
    onMediaSize?.(event.currentTarget.videoWidth, event.currentTarget.videoHeight);
  };

  if (!near) return <span ref={attachTarget} className="block size-px" aria-hidden />;
  if (gone || address === null) return <>{fallback}</>;
  if (url === null) return null;

  if (playing) {
    return (
      <video
        className={className}
        src={url}
        aria-label={file.filename}
        controls
        autoPlay
        loop
        playsInline
        onLoadedMetadata={onMetadata}
        onError={onError}
      />
    );
  }

  const thumbnail = (
    <>
      <video
        className={className}
        src={`${url}${FIRST_FRAME}`}
        aria-label={file.filename}
        preload="metadata"
        muted
        playsInline
        onLoadedMetadata={onMetadata}
        onError={onError}
      />
      <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <Play
          className="size-4 fill-white text-white drop-shadow-[0_0_2px_rgb(0_0_0)]"
          aria-hidden
        />
      </span>
    </>
  );
  if (!playable) {
    return <span className="relative grid size-full place-items-center">{thumbnail}</span>;
  }
  return (
    <button
      type="button"
      className="relative grid size-full place-items-center"
      aria-label={t('queue.detail.playVideo', { name: file.filename })}
      title={t('queue.detail.playVideo', { name: file.filename })}
      onClick={() => setPlaying(true)}
    >
      {thumbnail}
    </button>
  );
}
