// @vitest-environment jsdom
import { cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useCheckedPlace, type CheckPlace } from '@/components/shared/use-checked-place';
import { PRESS_GUARD_MS } from '@/lib/press-guard';

afterEach(cleanup);

function mount(checkPlace: CheckPlace | undefined) {
  const calls = { onPlace: vi.fn(), close: vi.fn(), refuse: vi.fn() };
  const { result } = renderHook(() => useCheckedPlace({ ...calls, checkPlace }));
  return { ...result.current, ...calls };
}

async function passGuard(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, PRESS_GUARD_MS + 10));
}

describe('決定の前の確かめ', () => {
  it('断られたら書かず閉じず、理由を出す', async () => {
    await passGuard();
    const picker = mount(() => Promise.resolve({ ok: false, notice: 'gone' }));
    picker.place('a.png [temp]');
    await waitFor(() => expect(picker.refuse).toHaveBeenCalledWith('gone'));
    expect(picker.onPlace).not.toHaveBeenCalled();
    expect(picker.close).not.toHaveBeenCalled();
  });

  it('通れば書いて閉じ、重ね押しでは 1 回だけ確かめる', async () => {
    await passGuard();
    const check = vi.fn<CheckPlace>((value) => Promise.resolve({ ok: true, value }));
    const picker = mount(check);
    picker.place('a.png [temp]');
    picker.place('a.png [temp]');
    await waitFor(() => expect(picker.onPlace).toHaveBeenCalledWith('a.png [temp]'));
    expect(picker.close).toHaveBeenCalledTimes(1);
    expect(check).toHaveBeenCalledTimes(1);
  });

  it('空の値（画像を外す）は確かめずに書く', () => {
    const check = vi.fn<CheckPlace>(() => Promise.resolve({ ok: false, notice: 'gone' }));
    const picker = mount(check);
    picker.place('');
    expect(picker.onPlace).toHaveBeenCalledWith('');
    expect(check).not.toHaveBeenCalled();
  });

  it('確かめが別の値を返したら、その値を書く', async () => {
    await passGuard();
    const picker = mount(() => Promise.resolve({ ok: true, value: 'copied' }));
    picker.place('a.png');
    await waitFor(() => expect(picker.onPlace).toHaveBeenCalledWith('copied'));
  });

  it('待っている間に別の画像を決定したら後の方だけを書き、やめたら書かない', async () => {
    await passGuard();
    const waiting = new Map<string, () => void>();
    const picker = mount(
      (value) =>
        new Promise((resolve) => {
          waiting.set(value, () => resolve({ ok: true, value }));
        }),
    );
    picker.place('first.png');
    picker.place('second.png');
    waiting.get('second.png')?.();
    waiting.get('first.png')?.();
    await waitFor(() => expect(picker.onPlace).toHaveBeenCalledWith('second.png'));
    picker.place('third.png');
    picker.cancel();
    waiting.get('third.png')?.();
    await Promise.resolve();
    expect(picker.onPlace).toHaveBeenCalledTimes(1);
  });
});
