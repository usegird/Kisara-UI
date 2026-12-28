import { describe, expect, it, vi } from 'vitest';

import { bridgeAnimationFrames } from '@/lib/frame-bridge';

function fakeWindow() {
  const queued = new Map<number, FrameRequestCallback>();
  let id = 0;
  const view = {
    closed: false,
    requestAnimationFrame: vi.fn((callback: FrameRequestCallback) => {
      id += 1;
      queued.set(id, callback);
      return id;
    }),
    cancelAnimationFrame: vi.fn((handle: number) => {
      queued.delete(handle);
    }),
  };
  const fire = (): void => {
    const callbacks = [...queued.values()];
    queued.clear();
    for (const callback of callbacks) callback(0);
  };
  return { view, fire, queued };
}

describe('描画の合図の橋渡し', () => {
  it('本体が合図を止めていても、別窓の合図で 1 回だけ呼ぶ', () => {
    const host = fakeWindow();
    const child = fakeWindow();
    const unbridge = bridgeAnimationFrames(child.view, host.view);
    const callback = vi.fn();
    host.view.requestAnimationFrame(callback);

    child.fire();
    expect(callback).toHaveBeenCalledTimes(1);
    host.fire();
    expect(callback).toHaveBeenCalledTimes(1);
    unbridge();
  });

  it('取り消せば、どちらの合図でも呼ばない', () => {
    const host = fakeWindow();
    const child = fakeWindow();
    const unbridge = bridgeAnimationFrames(child.view, host.view);
    const callback = vi.fn();
    const handle = host.view.requestAnimationFrame(callback);
    host.view.cancelAnimationFrame(handle);

    host.fire();
    child.fire();
    expect(callback).not.toHaveBeenCalled();
    unbridge();
  });

  it('外したら元の関数に戻り、閉じた別窓には頼まない', () => {
    const host = fakeWindow();
    const child = fakeWindow();
    const own = host.view.requestAnimationFrame;
    const unbridge = bridgeAnimationFrames(child.view, host.view);
    child.view.closed = true;
    host.view.requestAnimationFrame(vi.fn());
    expect(child.queued.size).toBe(0);

    unbridge();
    expect(host.view.requestAnimationFrame).toBe(own);
  });
});
