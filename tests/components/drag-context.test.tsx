// @vitest-environment jsdom
import { MouseSensor, useDraggable, useSensor, useSensors } from '@dnd-kit/core';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DragContext } from '@/components/ui/drag-context';
import { watchDragRelease } from '@/components/ui/drag-release';
import { useDragMonitor } from '@/hooks/ui/use-drag-monitor';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const afterTask = (): Promise<void> =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, 5)));

describe('離した知らせの見張り', () => {
  it('離した知らせの処理の中で止められなければ、知らされなかった終わりとして呼ぶ', async () => {
    const onLost = vi.fn();
    watchDragRelease(new MouseEvent('mousedown'), onLost);

    window.dispatchEvent(new MouseEvent('mouseup'));
    await afterTask();

    expect(onLost).toHaveBeenCalledTimes(1);
  });

  it('離した知らせの処理の中で止めれば呼ばない（dnd-kit が終わりを知らせたとき）', async () => {
    const onLost = vi.fn();
    const stop = watchDragRelease(new MouseEvent('mousedown'), onLost);
    const onUp = (): void => stop();
    document.addEventListener('mouseup', onUp);

    document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
    await afterTask();
    document.removeEventListener('mouseup', onUp);

    expect(onLost).not.toHaveBeenCalled();
  });

  it('Esc でも確かめ、キーボードで掴んだときは見張らない', async () => {
    const byMouse = vi.fn();
    const byKeyboard = vi.fn();
    watchDragRelease(new MouseEvent('mousedown'), byMouse);
    watchDragRelease(new KeyboardEvent('keydown'), byKeyboard);

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    window.dispatchEvent(new MouseEvent('mouseup'));
    await afterTask();

    expect(byMouse).toHaveBeenCalledTimes(1);
    expect(byKeyboard).not.toHaveBeenCalled();
  });
});

function Handle(): React.ReactElement {
  const { setNodeRef, listeners, attributes } = useDraggable({ id: 'item' });
  return (
    <button ref={setNodeRef} type="button" {...listeners} {...attributes}>
      掴む
    </button>
  );
}

function Monitor({ onCancel }: { readonly onCancel: () => void }): null {
  useDragMonitor({ onDragCancel: onCancel });
  return null;
}

function Board(props: {
  readonly onStart: () => void;
  readonly onEnd: () => void;
  readonly onCancel: () => void;
  readonly onMonitorCancel: () => void;
}): React.ReactElement {
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 4 } }));
  return (
    <DragContext
      sensors={sensors}
      onDragStart={props.onStart}
      onDragEnd={props.onEnd}
      onDragCancel={props.onCancel}
    >
      <Handle />
      <Monitor onCancel={props.onMonitorCancel} />
    </DragContext>
  );
}

describe('DragContext', () => {
  it('掴み始めてから描き直す前に離されたら、取り消しを本体と中の見張りへ 1 回ずつ知らせる', async () => {
    const handlers = {
      onStart: vi.fn(),
      onEnd: vi.fn(),
      onCancel: vi.fn(),
      onMonitorCancel: vi.fn(),
    };
    render(<Board {...handlers} />);

    fireEvent.mouseDown(screen.getByText('掴む'), { button: 0, clientX: 10, clientY: 10 });
    document.dispatchEvent(new MouseEvent('mousemove', { clientX: 10, clientY: 60 }));
    document.dispatchEvent(new MouseEvent('mouseup', { clientX: 10, clientY: 60 }));
    await afterTask();

    expect(handlers.onStart).toHaveBeenCalledTimes(1);
    expect(handlers.onEnd).not.toHaveBeenCalled();
    expect(handlers.onCancel).toHaveBeenCalledTimes(1);
    expect(handlers.onMonitorCancel).toHaveBeenCalledTimes(1);
  });

  it('描き直した後に離せば、ふつうの終わりだけを知らせる', async () => {
    const handlers = {
      onStart: vi.fn(),
      onEnd: vi.fn(),
      onCancel: vi.fn(),
      onMonitorCancel: vi.fn(),
    };
    render(<Board {...handlers} />);

    fireEvent.mouseDown(screen.getByText('掴む'), { button: 0, clientX: 10, clientY: 10 });
    act(() => {
      document.dispatchEvent(new MouseEvent('mousemove', { clientX: 10, clientY: 60 }));
    });
    act(() => {
      document.dispatchEvent(new MouseEvent('mouseup', { clientX: 10, clientY: 60 }));
    });
    await afterTask();

    expect(handlers.onEnd).toHaveBeenCalledTimes(1);
    expect(handlers.onCancel).not.toHaveBeenCalled();
    expect(handlers.onMonitorCancel).not.toHaveBeenCalled();
  });
});
