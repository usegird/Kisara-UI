import { cva } from 'class-variance-authority';
import { Expand, Hourglass, ImageOff, Loader2 } from 'lucide-react';

import { THUMBNAIL_FRAME } from '@/components/comfy/queue/card-list';
import { OutputImage } from '@/components/comfy/queue/OutputImage';
import { TOUR_QUEUE_THUMBNAIL } from '@/components/ui/tour-anchors';
import { t } from '@/i18n';
import type { OutputFileRef } from '@/port/files';
import type { QueueTask } from '@/queue/queue-tasks';

const STATE_OVER_IMAGE =
  'absolute inset-0 flex items-center justify-center bg-black/20 ' +
  'drop-shadow-[0_1px_2px_rgb(0_0_0/0.8)]';

const stateIcon = cva('size-5 stroke-[2.5]', {
  variants: { overImage: { true: 'text-neutral-300', false: '' } },
});

export function ThumbnailContent({
  task,
  file,
  baseUrl,
}: {
  readonly task: QueueTask;
  readonly file: OutputFileRef | null;
  readonly baseUrl: string;
}): React.ReactElement {
  if (file) {
    return (
      <OutputImage
        file={file}
        baseUrl={baseUrl}
        className="size-full object-cover"
        fallback={<ImageOff className="size-4" aria-hidden />}
        order={task.startedAt ?? undefined}
      />
    );
  }
  if (task.inputImage === undefined) return <StateIcon state={task.state} overImage={false} />;
  return (
    <span className="relative grid size-full place-items-center">
      <OutputImage file={task.inputImage} baseUrl={baseUrl} className="size-full object-cover" />
      <span className={STATE_OVER_IMAGE}>
        <StateIcon state={task.state} overImage />
      </span>
    </span>
  );
}

export function ThumbnailButton({
  task,
  file,
  baseUrl,
  label = t('queue.card.openImage'),
  hint = t('queue.card.openImageHint'),
  onOpen,
}: {
  readonly task: QueueTask;
  readonly file: OutputFileRef | null;
  readonly baseUrl: string;
  readonly label?: string;
  readonly hint?: string;
  readonly onOpen: () => void;
}): React.ReactElement {
  return (
    <button
      type="button"
      className={`${THUMBNAIL_FRAME} group/thumb relative focus-visible:outline-2`}
      aria-label={label}
      title={hint}
      data-tour={file === null ? undefined : TOUR_QUEUE_THUMBNAIL}
      onClick={onOpen}
    >
      <ThumbnailContent task={task} file={file} baseUrl={baseUrl} />
      <span
        className="absolute inset-0 flex items-center justify-center text-foreground
          bg-background/60 opacity-0 transition-opacity group-hover/thumb:opacity-100
          group-focus-visible/thumb:opacity-100"
        aria-hidden
      >
        <Expand className="size-4" />
      </span>
    </button>
  );
}

function StateIcon({
  state,
  overImage,
}: {
  readonly state: QueueTask['state'];
  readonly overImage: boolean;
}): React.ReactElement {
  const className = stateIcon({ overImage });
  if (state === 'pending') return <Hourglass className={className} aria-hidden />;
  if (state === 'running') {
    return <Loader2 className={`${className} motion-safe:animate-spin`} aria-hidden />;
  }
  return <ImageOff className={className} aria-hidden />;
}
