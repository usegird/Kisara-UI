// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { TourGuide } from '@/components/ui/tour-guide';
import { useTourSide } from '@/hooks/ui/use-tour-bubble';
import { t } from '@/i18n';
import { useTourStore, type TourDefinition } from '@/store/use-tour-store';

import { tourBubble as bubble } from '../helpers/tour';

const DRAG = 40;

beforeAll(() => {
  HTMLElement.prototype.setPointerCapture = () => undefined;
  HTMLElement.prototype.hasPointerCapture = () => false;
  HTMLElement.prototype.releasePointerCapture = () => undefined;
});

beforeEach(() => {
  useTourStore.getState().end();
});

afterEach(() => {
  act(() => useTourStore.getState().end());
  cleanup();
});

async function startTour(tour: TourDefinition): Promise<void> {
  await act(async () => {
    useTourStore.getState().start(tour);
    await Promise.resolve();
  });
}

function Page({ withTarget = true }: { readonly withTarget?: boolean }): React.ReactElement {
  return (
    <>
      {withTarget ? <div data-tour="panel">panel</div> : null}
      <button type="button" data-tour="item other">
        item
      </button>
      <TourGuide />
    </>
  );
}

describe('進み方', () => {
  it('removed は、出ていた要素が無くなったら次の段へ進む（どの方法で閉じても）', async () => {
    const { rerender } = render(<Page />);
    await startTour({
      id: 'removed',
      steps: [
        { target: 'panel', body: 'common.ok', advanceOn: 'removed' },
        { target: 'item', body: 'common.cancel' },
      ],
    });
    await waitFor(() => expect(bubble()).not.toBeNull());
    rerender(<Page withTarget={false} />);
    await waitFor(() => expect(useTourStore.getState().index).toBe(1));
  });

  it('removed は、まだ出ていない要素では進まない', async () => {
    render(<Page withTarget={false} />);
    await startTour({
      id: 'not-yet',
      steps: [
        { target: 'panel', body: 'common.ok', advanceOn: 'removed' },
        { target: 'item', body: 'common.cancel' },
      ],
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    expect(useTourStore.getState().index).toBe(0);
  });

  it('advanceOnClickOf の名前の要素が押されたら、指す要素の外でも次の段へ進む', async () => {
    render(<Page />);
    await startTour({
      id: 'click-of',
      steps: [
        { target: 'panel', body: 'common.ok', advanceOnClickOf: () => 'other' },
        { target: 'panel', body: 'common.cancel' },
      ],
    });
    await waitFor(() => expect(bubble()).not.toBeNull());
    fireEvent.click(screen.getByRole('button', { name: 'item' }));
    expect(useTourStore.getState().index).toBe(1);
  });
});

describe('吹き出しを掴んで動かす', () => {
  it('何も無い所を掴むと動き、Esc で掴む前の位置に戻る', async () => {
    render(<Page />);
    await startTour({ id: 'drag', steps: [{ target: 'panel', body: 'common.ok' }] });
    await waitFor(() => expect(bubble()).not.toBeNull());
    const popup = bubble() as HTMLElement;
    fireEvent.pointerDown(popup, { button: 0, clientX: 0, clientY: 0, pointerId: 1 });
    fireEvent.pointerMove(popup, { clientX: DRAG, clientY: DRAG, pointerId: 1 });
    await waitFor(() => expect(popup.style.translate).not.toBe(''));
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(popup.style.translate).toBe(''));
    expect(useTourStore.getState().tour).not.toBeNull();
  });

  it('文とボタンの上では掴まない', async () => {
    render(<Page />);
    await startTour({ id: 'no-drag', steps: [{ target: 'panel', body: 'common.ok' }] });
    await waitFor(() => expect(bubble()).not.toBeNull());
    const text = screen.getByText(t('common.ok'));
    fireEvent.pointerDown(text, { button: 0, clientX: 0, clientY: 0, pointerId: 1 });
    fireEvent.pointerMove(text, { clientX: DRAG, clientY: DRAG, pointerId: 1 });
    expect((bubble() as HTMLElement).style.translate).toBe('');
  });
});

describe('吹き出しを出す側', () => {
  function elementAt(rect: Partial<DOMRect>): HTMLElement {
    const element = document.createElement('div');
    element.getBoundingClientRect = () =>
      ({ top: 0, bottom: 0, left: 0, right: 0, ...rect }) as DOMRect;
    return element;
  }

  it('決めていなければ、画面の端までの空きがいちばん広い側', () => {
    const element = elementAt({
      top: innerHeight - 60,
      bottom: innerHeight - 20,
      left: innerWidth - 100,
      right: innerWidth - 20,
    });
    const { result } = renderHook(() => useTourSide(element, undefined));
    expect(result.current).toEqual({ side: 'left', fits: true });
  });

  it('画面の大きさが変わったら決め直す', () => {
    const across = { left: 0, right: innerWidth };
    let rect = { top: 0, bottom: 40, ...across };
    const element = document.createElement('div');
    element.getBoundingClientRect = () => rect as DOMRect;
    const { result } = renderHook(() => useTourSide(element, undefined));
    expect(result.current.side).toBe('bottom');
    rect = { top: innerHeight - 40, bottom: innerHeight, ...across };
    act(() => {
      globalThis.dispatchEvent(new Event('resize'));
    });
    expect(result.current.side).toBe('top');
  });

  it('いちばん広い側に収まらなければ、収まる側を選ぶ', () => {
    const element = elementAt({ top: 0, bottom: 300, left: 280, right: innerWidth - 10 });
    const { result } = renderHook(() => useTourSide(element, undefined));
    expect(result.current).toEqual({ side: 'bottom', fits: true });
  });

  it('どの側にも収まらなければ、要素に重ねて置くよう知らせる', () => {
    const element = elementAt({
      top: 10,
      bottom: innerHeight - 10,
      left: 10,
      right: innerWidth - 10,
    });
    const { result } = renderHook(() => useTourSide(element, undefined));
    expect(result.current.fits).toBe(false);
  });

  it('段で決めていればその側', () => {
    const { result } = renderHook(() => useTourSide(elementAt({}), 'right'));
    expect(result.current.side).toBe('right');
  });
});
