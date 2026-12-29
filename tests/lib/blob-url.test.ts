import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { blobUrl } from '@/lib/blob-url';

import { collectGarbage, LEAK_ALLOWANCE, LEAK_ROUNDS } from '../helpers/leak';

const real = {
  createObjectURL: URL.createObjectURL.bind(URL),
  revokeObjectURL: URL.revokeObjectURL.bind(URL),
};
let alive: Set<string>;

beforeEach(() => {
  alive = new Set();
  let made = 0;
  URL.createObjectURL = () => {
    const url = `blob:${String((made += 1))}`;
    alive.add(url);
    return url;
  };
  URL.revokeObjectURL = (url) => void alive.delete(url);
});
afterEach(() => {
  Object.assign(URL, real);
});

describe('blobUrl', () => {
  it('同じ Blob には同じ URL を返し、使っている間は無効にしない', async () => {
    const blob = new Blob(['x']);
    const url = blobUrl(blob);
    await collectGarbage();
    expect(blobUrl(blob)).toBe(url);
    expect(alive.has(url)).toBe(true);
  });

  it('使われなくなった Blob の URL を無効にする', async () => {
    for (let round = 0; round < LEAK_ROUNDS; round += 1) blobUrl(new Blob([String(round)]));
    expect(alive.size).toBe(LEAK_ROUNDS);
    await collectGarbage();
    expect(alive.size).toBeLessThanOrEqual(LEAK_ALLOWANCE);
  });
});
