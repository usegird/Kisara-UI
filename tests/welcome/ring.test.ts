import { describe, expect, it } from 'vitest';

import { ringMotion } from '@/welcome/ring';

const { keyframes, length } = ringMotion();
const angles = keyframes.map(({ transform }) =>
  Number(/rotateY\((-?[\d.]+)deg\)/.exec(String(transform))?.[1]),
);
const offsets = keyframes.map(({ offset }) => offset ?? Number.NaN);

function tiltAt(share: number): number {
  return Math.abs(angles[offsets.findIndex((offset) => offset >= share)] ?? Number.NaN);
}

describe('ringMotion', () => {
  it('正面から始まって一周し、向きも道のりも後戻りしない', () => {
    expect([angles[0], angles.at(-1), offsets[0], offsets.at(-1)]).toEqual([0, -360, 0, 1]);
    expect(angles.every((angle, i) => i === 0 || angle < (angles[i - 1] ?? 0))).toBe(true);
    expect(offsets.every((offset, i) => i === 0 || offset > (offsets[i - 1] ?? 1))).toBe(true);
  });

  it('円より四角に近い。正面のまわりは円より傾きが緩く、角は 45 度', () => {
    expect(length).toBeGreaterThan(2 * Math.PI);
    expect(tiltAt(1 / 18)).toBeLessThan(360 / 18);
    expect(tiltAt(1 / 8)).toBeCloseTo(45, 0);
  });
});
