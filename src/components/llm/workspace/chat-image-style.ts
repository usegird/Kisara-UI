import { cva } from 'class-variance-authority';

import { PERCENT } from '@/components/ui/units';
import type { MessageKey } from '@/i18n';
import {
  CHAT_MIN_HEIGHT,
  CHAT_MIN_WIDTH,
  CHAT_SIDE_ROOM,
  type ChatImagePlace,
} from '@/store/settings-fields/chat-image';

const FOCUS_STEP = 5;

const COLUMN_CHROME = 12;

const CHAT_TOP_ROOM = 8;

const WHEEL_LINE_HEIGHT = 16;

export const PLACE_LABEL: Readonly<Record<ChatImagePlace, MessageKey>> = {
  left: 'llm.image.place.left',
  right: 'llm.image.place.right',
  top: 'llm.image.place.top',
  aboveInput: 'llm.image.place.aboveInput',
  background: 'llm.image.place.background',
};

export const FOCUS_KEY_STEP: Readonly<Partial<Record<string, readonly [number, number]>>> = {
  ArrowLeft: [-FOCUS_STEP, 0],
  ArrowRight: [FOCUS_STEP, 0],
  ArrowUp: [0, -FOCUS_STEP],
  ArrowDown: [0, FOCUS_STEP],
};

export const WHEEL_TO_LOG = 'data-wheel-to-log';

export const STACKED_ROW = `flex shrink-0 justify-center pt-2 pr-[calc(var(--chat-pad-r,0px)+1rem)]
  pl-[calc(var(--chat-pad-l,0px)+1rem)]`;

export const STACKED_DIALOGS = `${STACKED_ROW} flex-col items-center gap-2 max-md:max-h-[40cqh]
  max-md:justify-start max-md:overflow-y-auto max-md:*:shrink-0`;

export const ZONE_FRAME = 'pointer-events-none absolute inset-0 z-30 flex';
export const ZONE_SIDE_STYLE: Readonly<Record<'left' | 'right', React.CSSProperties>> = {
  left: { position: 'relative', flex: '1 0 calc(var(--chat-pad-l, 0px) + 1rem)', minWidth: '40px' },
  right: {
    position: 'relative',
    flex: '1 0 calc(var(--chat-pad-r, 0px) + 1rem)',
    minWidth: '40px',
  },
};
export const ZONE_CENTER_STYLE: React.CSSProperties = {
  position: 'relative',
  flex: '0 1 46rem',
  minWidth: 0,
};

export const zone = cva(
  'pointer-events-none absolute overflow-hidden rounded-lg border-2 border-dashed',
  {
    variants: {
      place: {
        left: 'top-column-top bottom-column-bottom left-2 right-1',
        right: 'top-column-top bottom-column-bottom left-1 right-2',
        top: 'top-column-top inset-x-0 h-1/4',
        aboveInput: 'bottom-column-bottom inset-x-0 h-1/4',
        background: 'top-[calc(25%+16px)] bottom-[calc(25%+16px)] inset-x-0',
      },
      over: {
        true: 'border-primary bg-primary/10',
        false: 'border-muted-foreground/40 bg-background/60',
      },
      shown: { true: '', false: 'invisible' },
    },
  },
);

export const sideColumn = cva(
  `pointer-events-none absolute inset-y-0 z-20 hidden pt-column-top pb-column-bottom md:flex`,
  { variants: { place: { left: 'left-0 flex-row-reverse pl-2', right: 'right-0 flex-row pr-2' } } },
);

export const sideColumnBody = cva('flex min-h-0 flex-col gap-2', {
  variants: { place: { left: 'w-(--chat-col-l)', right: 'w-(--chat-col-r)' } },
});

export const sidePad = cva(
  [
    'md:[--chat-c:min(48rem,100cqw_-_var(--chat-a-l)_-_var(--chat-a-r))]',
    'md:[--chat-pad-l:clamp(var(--chat-a-l),(100cqw_-_var(--chat-c))_/_2,100cqw_-_var(--chat-a-r)_-_var(--chat-c))]',
    'md:[--chat-pad-r:calc(100cqw_-_var(--chat-pad-l)_-_var(--chat-c))]',
  ],
  {
    variants: {
      left: {
        true: '[--chat-a-l:calc(var(--chat-col-l)_+_12px)]',
        false: '[--chat-a-l:0px]',
      },
      right: {
        true: '[--chat-a-r:calc(var(--chat-col-r)_+_12px)]',
        false: '[--chat-a-r:0px]',
      },
    },
  },
);

export const FRAME_SHAPE =
  'group/frame pointer-events-auto relative shrink-0 overflow-hidden rounded-md';

export const handle = cva(
  `absolute z-10 outline-none before:pointer-events-none before:absolute before:border-dashed
    before:border-foreground/60 before:opacity-0 hover:before:opacity-100
    focus-visible:before:opacity-100`,
  {
    variants: {
      at: {
        n: 'inset-x-0 top-0 h-2 cursor-ns-resize before:inset-x-0 before:top-0 before:border-t-2',
        s: 'inset-x-0 bottom-0 h-2 cursor-ns-resize before:inset-x-0 before:bottom-0 before:border-b-2',
        e: 'inset-y-0 right-0 w-2 cursor-ew-resize before:inset-y-0 before:right-0 before:border-r-2',
        w: 'inset-y-0 left-0 w-2 cursor-ew-resize before:inset-y-0 before:left-0 before:border-l-2',
      },
    },
  },
);

export type HandleAt = 'n' | 's' | 'e' | 'w';

export const HANDLE_SIGN: Readonly<Record<HandleAt, readonly [number, number]>> = {
  n: [0, -1],
  s: [0, 1],
  e: [1, 0],
  w: [-1, 0],
};

export const HANDLES_OF: Readonly<Record<ChatImagePlace, readonly HandleAt[]>> = {
  right: ['n'],
  left: ['n'],
  top: ['s', 'w', 'e'],
  aboveInput: ['n', 'w', 'e'],
  background: [],
};

export const clampPercent = (value: number): number => Math.max(0, Math.min(PERCENT, value));

export function columnWidthStyle(
  widths: { readonly left: number; readonly right: number },
  columns: number,
): React.CSSProperties {
  const count = Math.max(columns, 1);
  const free = `100cqw - ${String(CHAT_MIN_WIDTH + CHAT_SIDE_ROOM + count * COLUMN_CHROME)}px`;
  const room = `calc((${free}) / ${String(count)})`;
  const of = (width: number): string => `min(${String(width)}px, max(0px, ${room}))`;
  return {
    '--chat-col-l': of(widths.left),
    '--chat-col-r': of(widths.right),
  } as React.CSSProperties;
}

export function frameStyle({
  side,
  width,
  height,
}: {
  readonly side: boolean;
  readonly width: number;
  readonly height: number;
}): React.CSSProperties {
  if (side) return { width: '100%', height: `${String(height)}px`, maxHeight: '100%' };
  const room = `(100cqh - ${String(CHAT_MIN_HEIGHT + CHAT_TOP_ROOM)}px)`;
  const limit = `100%, max(48px, calc(${room} * ${String(width)} / ${String(height)}))`;
  return {
    width: `min(${String(width)}px, ${limit})`,
    aspectRatio: `${String(width)} / ${String(height)}`,
  };
}

export function forwardWheel(event: React.WheelEvent<HTMLElement>): void {
  if (!(event.target instanceof Element) || event.target.closest(`[${WHEEL_TO_LOG}]`) === null) {
    return;
  }
  const log = event.currentTarget.querySelector('[role="log"]');
  const unit = event.deltaMode === 1 ? WHEEL_LINE_HEIGHT : 1;
  log?.scrollBy({ top: event.deltaY * unit, left: 0 });
}
