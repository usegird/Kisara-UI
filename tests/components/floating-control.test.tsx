// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { FloatingControl } from '@/components/comfy/queue/FloatingControl';
import { useSettingsStore } from '@/store/use-settings-store';
import { useSidePanelStore } from '@/store/use-side-panel-store';

const LAYER = { width: 800, height: 600 };
const PANEL = { width: 200, height: 40 };

function stubSizes(layer: { width: number; height: number }): void {
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(layer.width);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(layer.height);
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(PANEL.width);
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(PANEL.height);
}

beforeEach(() => {
  useSettingsStore.setState({ controlPosition: null });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('重なりの順', () => {
  it('LLM ペインが見えている間だけ、ペイン（z-20）より上に出さない', () => {
    const { container } = render(<FloatingControl connected={false} />);
    const layer = (): number => Number((container.firstElementChild as HTMLElement).style.zIndex);
    expect(layer()).toBeGreaterThan(20);
    act(() => useSidePanelStore.setState({ chatOpen: true, chatSlide: null }));
    expect(layer()).toBeLessThanOrEqual(20);
    act(() => useSidePanelStore.setState({ chatOpen: false, chatSlide: 'out' }));
    expect(layer()).toBeLessThanOrEqual(20);
    act(() => useSidePanelStore.setState({ chatSlide: null }));
    expect(layer()).toBeGreaterThan(20);
  });
});

describe('残した場所がタブの外', () => {
  it('はみ出さない所まで内側へ移して残す', () => {
    stubSizes(LAYER);
    useSettingsStore.setState({ controlPosition: { left: 1500, bottom: 900 } });
    render(<FloatingControl connected={false} />);
    expect(useSettingsStore.getState().controlPosition).toEqual({ left: 600, bottom: 560 });
  });

  it('内側なら変えない。層が隠れて大きさが 0 のときも変えない', () => {
    stubSizes(LAYER);
    const inside = { left: 100, bottom: 20 };
    useSettingsStore.setState({ controlPosition: inside });
    const { unmount } = render(<FloatingControl connected={false} />);
    expect(useSettingsStore.getState().controlPosition).toBe(inside);
    unmount();

    vi.restoreAllMocks();
    stubSizes({ width: 0, height: 0 });
    const outside = { left: 1500, bottom: 900 };
    useSettingsStore.setState({ controlPosition: outside });
    render(<FloatingControl connected={false} />);
    expect(useSettingsStore.getState().controlPosition).toBe(outside);
  });
});
