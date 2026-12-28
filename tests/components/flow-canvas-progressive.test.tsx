// @vitest-environment jsdom
import { act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { renderChainCanvas, setupFlowCanvas } from '../helpers/flow-canvas';

const LONG_CHAIN = 150;
const MAX_FRAMES = 60;
const FRAME_MS = 16;
const SETTLE_MS = 150;
const TEST_TIMEOUT_MS = 30_000;

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});
setupFlowCanvas();

function drawnCards(): number {
  return document.querySelectorAll('[data-sort-id]').length;
}

function shownGroups(): number {
  return document.querySelectorAll('[data-variable-panel] [data-flow-item]').length;
}

function advance(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

function nextFrame(): void {
  advance(FRAME_MS);
  advance(1);
}

describe('カードの列を上から順に描く', () => {
  it(
    '最初は先頭の数枚だけを描き、変数の列は描いたカードのまとまりだけを出す',
    { timeout: TEST_TIMEOUT_MS },
    () => {
      renderChainCanvas(LONG_CHAIN);
      expect(drawnCards()).toBe(6);

      const seen: number[] = [];
      for (let frame = 0; frame < MAX_FRAMES && drawnCards() < LONG_CHAIN; frame++) {
        expect(shownGroups()).toBeLessThanOrEqual(drawnCards());
        seen.push(drawnCards());
        nextFrame();
      }
      expect(seen.length).toBeGreaterThan(1);

      advance(SETTLE_MS);
      expect(drawnCards()).toBe(LONG_CHAIN);
      expect(shownGroups()).toBe(LONG_CHAIN);
    },
  );
});
