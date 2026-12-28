import { describe, expect, it, vi } from 'vitest';

import {
  createReachCheck,
  MAX_REQUEST_SUSPICIONS,
  REACH_CHECK_GAP_MS,
} from '@/store/kit/reach-check';

function setup(alive: boolean) {
  let time = Date.UTC(2026, 0, 1, 8, 59, 1);
  const check = vi.fn(() => Promise.resolve(alive));
  const suspect = vi.fn();
  const reach = createReachCheck({ check, suspect, now: () => time });
  const pass = (ms: number): void => {
    time += ms;
  };
  return { reach, check, suspect, pass };
}

const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

describe('要求が届かなかったときの確かめ', () => {
  it('ComfyUI に届けば口を疑わない（生きている口を落とさない）', async () => {
    const { reach, check, suspect } = setup(true);
    reach.onUnreachable();
    await settle();
    expect(check).toHaveBeenCalledTimes(1);
    expect(suspect).not.toHaveBeenCalled();
  });

  it('届かなければ口を疑う。続けて失敗した要求の分は 1 回の確かめにまとめる', async () => {
    const { reach, check, suspect } = setup(false);
    reach.onUnreachable();
    reach.onUnreachable();
    reach.onUnreachable();
    await settle();
    expect(check).toHaveBeenCalledTimes(1);
    expect(suspect).toHaveBeenCalledTimes(1);
  });

  it('前に確かめてから間が空くまでは確かめない', async () => {
    const { reach, check, pass } = setup(true);
    reach.onUnreachable();
    await settle();
    pass(REACH_CHECK_GAP_MS - 1);
    reach.onUnreachable();
    await settle();
    expect(check).toHaveBeenCalledTimes(1);
    pass(1);
    reach.onUnreachable();
    await settle();
    expect(check).toHaveBeenCalledTimes(2);
  });

  it('口を疑うのは 1 回の接続で上限まで。つなぎ直したら数え直す', async () => {
    const { reach, suspect, pass } = setup(false);
    for (let i = 0; i < MAX_REQUEST_SUSPICIONS + 2; i += 1) {
      reach.onUnreachable();
      await settle();
      pass(REACH_CHECK_GAP_MS);
    }
    expect(suspect).toHaveBeenCalledTimes(MAX_REQUEST_SUSPICIONS);

    reach.reset();
    reach.onUnreachable();
    await settle();
    expect(suspect).toHaveBeenCalledTimes(MAX_REQUEST_SUSPICIONS + 1);
  });
});
