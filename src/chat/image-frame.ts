import { normalizeInRange } from '@/lib/clamp';
import { isRecord } from '@/lib/guards';

export const CHAT_IMAGE_SIZE = { min: 48, max: 1600, width: 320, height: 480 } as const;

export const CHAT_IMAGE_FOCUS = 50;

const MAX_IMAGE_FOCUS = 100;
const FOCUS_STEPS_PER_PERCENT = 10;

export interface ChatImageFrame {
  readonly width: number;
  readonly height: number;
  readonly focusX: number;
  readonly focusY: number;
}

export function parseImageFrame(raw: unknown): ChatImageFrame | null {
  if (!isRecord(raw)) return null;
  return {
    width: normalizeChatImageSize(raw.width, CHAT_IMAGE_SIZE.width),
    height: normalizeChatImageSize(raw.height, CHAT_IMAGE_SIZE.height),
    focusX: normalizeChatImageFocus(raw.focusX),
    focusY: normalizeChatImageFocus(raw.focusY),
  };
}

export function sameImageFrame(a: ChatImageFrame, b: ChatImageFrame): boolean {
  return (
    a.width === b.width && a.height === b.height && a.focusX === b.focusX && a.focusY === b.focusY
  );
}

export function normalizeChatImageFocus(value: unknown): number {
  const focus = normalizeInRange(value, {
    initial: CHAT_IMAGE_FOCUS,
    min: 0,
    max: MAX_IMAGE_FOCUS,
  });
  return Math.round(focus * FOCUS_STEPS_PER_PERCENT) / FOCUS_STEPS_PER_PERCENT;
}

export function normalizeChatImageSize(value: unknown, fallback: number): number {
  return normalizeInRange(
    value,
    { initial: fallback, min: CHAT_IMAGE_SIZE.min, max: CHAT_IMAGE_SIZE.max },
    { round: true },
  );
}
