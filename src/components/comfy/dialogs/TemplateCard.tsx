import { cva } from 'class-variance-authority';
import { Loader2, Music } from 'lucide-react';
import { useState } from 'react';

import type { WorkflowTemplate } from '@/graph/template-filter';
import { useComfySrc } from '@/hooks/comfy/use-comfy-src';
import type { Point } from '@/lib/point';
import { isComposingKey } from '@/lib/text-entry';
import { comfyPort } from '@/store/ports/comfy-port';

const thumbnail = cva('size-full object-cover', {
  variants: { ready: { true: '', false: 'opacity-0' } },
});

const card = cva('hover:bg-accent flex h-64 flex-col overflow-hidden rounded-md border text-left', {
  variants: { selected: { true: 'ring-ring ring-2', false: '' } },
});

export interface TemplateCardProps {
  readonly template: WorkflowTemplate;
  readonly baseUrl: string;
  readonly selected: boolean;
  readonly onSelect: (template: WorkflowTemplate, point: Point, box: DOMRect) => void;
  readonly onOpen: (template: WorkflowTemplate) => void;
}

export function TemplateCard({
  template,
  baseUrl,
  selected,
  onSelect,
  onOpen,
}: TemplateCardProps): React.ReactElement {
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const src = useComfySrc(() => comfyPort().workflows.templateThumbnailSrc(baseUrl, template));

  const onClick = (event: React.MouseEvent<HTMLButtonElement>): void => {
    if (event.detail >= 2) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const point =
      event.detail === 0
        ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
        : { x: event.clientX, y: event.clientY };
    onSelect(template, point, rect);
  };
  const onKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>): void => {
    if (event.key !== 'Enter' || !selected || isComposingKey(event)) return;
    event.preventDefault();
    onOpen(template);
  };

  return (
    <button
      type="button"
      className={card({ selected })}
      title={template.description || template.title}
      data-template-card=""
      aria-pressed={selected}
      onClick={onClick}
      onDoubleClick={() => onOpen(template)}
      onKeyDown={onKeyDown}
    >
      <span className="bg-muted relative flex h-40 w-full shrink-0 items-center justify-center">
        {src === null || state === 'failed' ? (
          template.mediaType === 'audio' ? (
            <Music className="text-muted-foreground/60 size-8" aria-hidden />
          ) : (
            <span className="text-muted-foreground px-2 text-center text-xs">{template.title}</span>
          )
        ) : (
          <>
            <img
              src={src}
              alt=""
              loading="lazy"
              decoding="async"
              className={thumbnail({ ready: state === 'ready' })}
              onLoad={() => setState('ready')}
              onError={() => setState('failed')}
            />
            {state === 'ready' ? null : (
              <Loader2
                className="text-muted-foreground absolute size-5 motion-safe:animate-spin"
                aria-hidden
              />
            )}
          </>
        )}
      </span>
      <span className="w-full truncate px-2 pt-1.5 text-sm font-medium">{template.title}</span>
      <span className="text-muted-foreground line-clamp-3 px-2 pt-0.5 text-2xs">
        {template.description}
      </span>
    </button>
  );
}
