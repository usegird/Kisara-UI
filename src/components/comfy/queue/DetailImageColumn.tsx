import { useState } from 'react';

import { OutputFileInfo } from '@/components/comfy/queue/OutputFileInfo';
import { OutputImage } from '@/components/comfy/queue/OutputImage';
import { ViewerImageActions } from '@/components/comfy/queue/ViewerImageActions';
import { PERCENT } from '@/components/ui/units';
import { useAllGone, useOutputGone } from '@/hooks/run/use-output-gone';
import { useIncrementalList } from '@/hooks/ui/use-incremental-list';
import { t } from '@/i18n';
import { isVideoFile } from '@/lib/media-file';
import type { OutputFileRef } from '@/port/files';

export interface DetailImage {
  readonly key: string;
  readonly file: OutputFileRef;
  readonly until?: number | undefined;
  readonly producer?: string | undefined;
}

export interface DetailImageColumnProps {
  readonly images: readonly DetailImage[];
  readonly baseUrl: string;
  readonly ratio: number;
  readonly step?: number | undefined;
  readonly resetKey?: string | undefined;
}

export function DetailImageColumn({
  images,
  baseUrl,
  ratio,
  step,
  resetKey = '',
}: DetailImageColumnProps): React.ReactElement {
  const { count, done, sentinelRef } = useIncrementalList(
    images.length,
    step ?? Number.POSITIVE_INFINITY,
    resetKey,
  );
  const empty = useAllGone(images, baseUrl);

  return (
    <div
      className="bg-muted/30 relative flex min-w-0 shrink-0 flex-col gap-2 overflow-y-auto p-4
        [container-type:size]"
      style={{ width: `${String(ratio * PERCENT)}%` }}
    >
      {empty ? <p className="text-muted-foreground text-xs">{t('queue.dialog.noImages')}</p> : null}
      {images.slice(0, count).map((image) => (
        <DetailImageItem key={image.key} image={image} baseUrl={baseUrl} />
      ))}
      {done ? null : <div ref={sentinelRef} className="h-px shrink-0" aria-hidden />}
    </div>
  );
}

function DetailImageItem({
  image,
  baseUrl,
}: {
  readonly image: DetailImage;
  readonly baseUrl: string;
}): React.ReactElement {
  const { file, until, producer } = image;
  const { gone, onGone } = useOutputGone(baseUrl, file, until);
  const [size, setSize] = useState<{ readonly width: number; readonly height: number } | null>(
    null,
  );
  const onMediaSize = (width: number, height: number): void => {
    setSize((current) =>
      current?.width === width && current.height === height ? current : { width, height },
    );
  };
  return (
    <div className="max-w-full min-w-0 self-center">
      <DetailImageFrame
        file={file}
        gone={gone}
        info={<OutputFileInfo file={file} baseUrl={baseUrl} producer={producer} size={size} />}
      >
        <OutputImage
          file={file}
          until={until}
          baseUrl={baseUrl}
          className="block max-h-[calc(100cqh-3.5rem)] max-w-full rounded border object-contain"
          playable
          onMediaSize={onMediaSize}
          onGone={onGone}
        />
      </DetailImageFrame>
    </div>
  );
}

interface DetailImageFrameProps {
  readonly file: OutputFileRef;
  readonly children: React.ReactNode;
  readonly gone?: boolean | undefined;
  readonly info?: React.ReactNode;
}

export function DetailImageFrame({
  file,
  children,
  gone = false,
  info,
}: DetailImageFrameProps): React.ReactElement {
  return (
    <div className="flex max-w-full min-w-0 flex-col gap-1">
      {gone ? null : (
        <div className="flex min-h-5 min-w-0 items-center gap-2">
          {info}
          {isVideoFile(file.filename) ? null : <ViewerImageActions file={file} place="row" />}
        </div>
      )}
      <div className="max-w-full self-end">{children}</div>
    </div>
  );
}
