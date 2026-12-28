import { useDraggable } from '@dnd-kit/core';
import { Move } from 'lucide-react';
import { useRef, useState } from 'react';

import { AvatarTools } from '@/components/llm/workspace/AvatarControls';
import { DRAG_ID } from '@/components/llm/workspace/chat-image-drag';
import {
  clampPercent,
  FOCUS_KEY_STEP,
  FRAME_SHAPE,
  frameStyle,
  handle,
  HANDLE_SIGN,
  HANDLES_OF,
  WHEEL_TO_LOG,
  type HandleAt,
} from '@/components/llm/workspace/chat-image-style';
import {
  currentImageFrame,
  setImageFrame,
  useImageFrame,
} from '@/components/llm/workspace/use-image-frame';
import { draggableAttributes } from '@/components/ui/drag-announcements';
import { useDragFrom } from '@/hooks/ui/use-drag-from';
import { t } from '@/i18n';
import { panPercent, panReset, panTo } from '@/lib/pan';
import { KEYBOARD_RESIZE_STEP } from '@/lib/resize-step';
import { CHAT_IMAGE_SIZE, type ChatImagePlace } from '@/store/settings-fields/chat-image';

const KEY_STEP: Readonly<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

const TAP_TOLERANCE = 4;

export interface ImageFrameProps {
  readonly chatId: string;
  readonly url: string;
  readonly side: boolean;
  readonly place: ChatImagePlace;
}

export function ImageFrame({ chatId, url, side, place }: ImageFrameProps): React.ReactElement {
  const { width, height, focusX, focusY } = useImageFrame(chatId);
  const label = t('llm.image.label');
  const { setNodeRef, setActivatorNodeRef, attributes, listeners } = useDraggable({
    id: DRAG_ID,
    data: { label },
    attributes: draggableAttributes(),
  });
  const pressed = useRef<{ readonly x: number; readonly y: number } | null>(null);
  const [tap, setTap] = useState<{
    readonly x: number;
    readonly y: number;
    readonly key: number;
  } | null>(null);
  const onImageKeyDown = (event: React.KeyboardEvent<HTMLImageElement>): void => {
    const delta = FOCUS_KEY_STEP[event.key];
    if (delta === undefined) return;
    event.preventDefault();
    event.stopPropagation();
    setImageFrame(chatId, {
      focusX: clampPercent(focusX + delta[0]),
      focusY: clampPercent(focusY + delta[1]),
    });
  };
  const onImageMouseMove = (event: React.MouseEvent<HTMLImageElement>): void =>
    panTo(event.currentTarget, event.nativeEvent.offsetX, event.nativeEvent.offsetY);
  const onImageMouseLeave = (event: React.MouseEvent<HTMLImageElement>): void =>
    panReset(event.currentTarget);
  const onImageMouseDown = (event: React.MouseEvent<HTMLImageElement>): void => {
    pressed.current = { x: event.clientX, y: event.clientY };
  };
  const onImageClick = (event: React.MouseEvent<HTMLImageElement>): void => {
    const from = pressed.current;
    pressed.current = null;
    if (
      from === null ||
      Math.hypot(event.clientX - from.x, event.clientY - from.y) > TAP_TOLERANCE
    ) {
      return;
    }
    const image = event.currentTarget;
    const { offsetX, offsetY } = event.nativeEvent;
    setImageFrame(chatId, {
      focusX: Number.parseFloat(panPercent(offsetX, image.clientWidth)),
      focusY: Number.parseFloat(panPercent(offsetY, image.clientHeight)),
    });
    panReset(image);
    setTap({ x: offsetX, y: offsetY, key: event.timeStamp });
  };
  const onTapEnd = (): void => setTap(null);
  return (
    <div
      ref={setNodeRef}
      className={FRAME_SHAPE}
      style={frameStyle({ side, width, height })}
      role="group"
      aria-label={label}
      {...{ [WHEEL_TO_LOG]: '' }}
    >
      <img
        src={url}
        alt={t('llm.image.focusPoint', {
          x: String(Math.round(focusX)),
          y: String(Math.round(focusY)),
        })}
        tabIndex={0}
        aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown"
        draggable={false}
        className="size-full object-cover"
        onKeyDown={onImageKeyDown}
        style={{
          objectPosition: `var(--pan-x, ${String(focusX)}%) var(--pan-y, ${String(focusY)}%)`,
        }}
        onMouseMove={onImageMouseMove}
        onMouseLeave={onImageMouseLeave}
        onMouseDown={onImageMouseDown}
        onClick={onImageClick}
      />
      {tap === null ? null : (
        <span
          key={tap.key}
          className="kisara-tap pointer-events-none absolute z-10 size-12 rounded-full border-2
            border-white bg-white/30 shadow-sm"
          style={{ left: tap.x, top: tap.y }}
          onAnimationEnd={onTapEnd}
          aria-hidden
        />
      )}
      <div
        className="absolute top-1 right-1 z-20 rounded-md bg-background/60 p-0.5 opacity-0
          group-focus-within/frame:opacity-100 group-hover/frame:opacity-100
          pointer-coarse:opacity-75"
      >
        <AvatarTools
          chatId={chatId}
          move={
            <button
              ref={setActivatorNodeRef}
              type="button"
              className="text-muted-foreground hover:text-foreground hover:bg-background/80
                inline-flex size-6 cursor-grab items-center justify-center rounded-sm"
              aria-label={t('llm.image.move')}
              title={t('llm.image.hint')}
              {...attributes}
              {...listeners}
            >
              <Move className="size-3.5" aria-hidden />
            </button>
          }
        />
      </div>
      {HANDLES_OF[place].map((at) => (
        <ResizeHandle key={at} chatId={chatId} at={at} centered={!side} />
      ))}
    </div>
  );
}

function ResizeHandle({
  chatId,
  at,
  centered,
}: {
  readonly chatId: string;
  readonly at: HandleAt;
  readonly centered: boolean;
}): React.ReactElement {
  const [sx, sy] = HANDLE_SIGN[at];
  const scale = centered ? 2 : 1;
  const drag = useDragFrom(
    (event) => {
      const frame = currentImageFrame(chatId);
      const max = maxWidthOf(event.currentTarget, centered);
      return { width: Math.min(frame.width, max), height: frame.height, max };
    },
    (from, dx, dy) =>
      setImageFrame(chatId, {
        width: Math.min(from.width + sx * scale * dx, from.max),
        height: from.height + sy * dy,
      }),
  );
  const vertical = sx !== 0;
  const { width, height } = useImageFrame(chatId);
  const stopPropagation = (event: React.SyntheticEvent): void => event.stopPropagation();
  const onHandleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    const step = KEY_STEP[event.key];
    if (step === undefined || (step[0] !== 0) !== vertical) return;
    const [kx, ky] = step;
    const max = maxWidthOf(event.currentTarget, centered);
    setImageFrame(chatId, {
      width: Math.min(Math.min(width, max) + sx * scale * kx * KEYBOARD_RESIZE_STEP, max),
      height: height + sy * ky * KEYBOARD_RESIZE_STEP,
    });
    event.preventDefault();
    event.stopPropagation();
  };
  return (
    <div
      className={handle({ at })}
      role="separator"
      tabIndex={0}
      aria-orientation={vertical ? 'vertical' : 'horizontal'}
      aria-label={t('llm.image.frameSize', { width, height })}
      title={t('llm.image.frameHint')}
      {...drag}
      onMouseDown={stopPropagation}
      onTouchStart={stopPropagation}
      onKeyDown={onHandleKeyDown}
    />
  );
}

function maxWidthOf(handleElement: HTMLElement, stacked: boolean): number {
  const row = handleElement.parentElement?.parentElement;
  if (!stacked || row === null || row === undefined || row.clientWidth === 0) {
    return Number.POSITIVE_INFINITY;
  }
  const style = getComputedStyle(row);
  const content = row.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  return Math.max(CHAT_IMAGE_SIZE.min, Math.floor(content));
}

export function BackgroundImage({
  chatId,
  url,
}: {
  readonly chatId: string;
  readonly url: string;
}): React.ReactElement {
  const { focusX, focusY } = useImageFrame(chatId);
  return (
    <img
      src={url}
      alt=""
      className="pointer-events-none absolute inset-x-0 top-column-top bottom-column-bottom w-full
        h-[calc(100%-var(--spacing-column-top)-var(--spacing-column-bottom))]
        rounded-md rounded-tr-none object-cover opacity-45"
      style={{ objectPosition: `${String(focusX)}% ${String(focusY)}%` }}
    />
  );
}

export function MoveGrip({ id = DRAG_ID }: { readonly id?: string }): React.ReactElement {
  const label = t('llm.image.label');
  const { setNodeRef, attributes, listeners } = useDraggable({
    id,
    data: { label },
    attributes: draggableAttributes(),
  });
  return (
    <button
      ref={setNodeRef}
      type="button"
      className="text-muted-foreground hover:text-foreground hover:bg-background/80 inline-flex
        size-6 cursor-grab items-center justify-center rounded-sm"
      aria-label={t('llm.image.move')}
      title={t('llm.image.hint')}
      {...attributes}
      {...listeners}
    >
      <Move className="size-3.5" aria-hidden />
    </button>
  );
}
