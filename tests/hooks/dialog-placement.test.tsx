// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { useDialogPlacement } from '@/hooks/ui/use-dialog-placement';
import type { DialogRect } from '@/lib/dialog-rect';

const ORIGINAL = { width: window.innerWidth, height: window.innerHeight };

afterEach(() => {
  cleanup();
  resizeWindow(ORIGINAL.width, ORIGINAL.height);
});

function resizeWindow(width: number, height: number): void {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: height });
  act(() => {
    window.dispatchEvent(new Event('resize'));
  });
}

function Frame({ rect }: { readonly rect: DialogRect }): React.ReactElement {
  const { style } = useDialogPlacement(rect, () => undefined);
  return <div data-testid="frame" style={style} />;
}

describe('窓の大きさが変わったとき', () => {
  it('右下へ寄せた枠は、窓を狭めると画面の中へ寄り、広げると元の位置へ戻る', () => {
    resizeWindow(1600, 1000);
    render(<Frame rect={{ left: 1520, top: 920, width: 496, height: 320 }} />);
    const frame = screen.getByTestId('frame');
    expect(frame.style.left).toBe('1520px');

    resizeWindow(700, 450);
    expect(frame.style.left).toBe('620px');
    expect(frame.style.top).toBe('370px');

    resizeWindow(1600, 1000);
    expect(frame.style.left).toBe('1520px');
  });
});
