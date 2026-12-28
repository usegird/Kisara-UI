import type { ClientRect } from '@dnd-kit/core';

export function clientBox(top: number, height: number): ClientRect {
  return { top, left: 0, right: 100, bottom: top + height, width: 100, height };
}
