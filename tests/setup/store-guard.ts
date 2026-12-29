import { afterEach, beforeEach, vi } from 'vitest';
import type { StateCreator } from 'zustand';

import { guarded, resetGuard, takeFaults } from '../helpers/store-guard';

vi.mock('zustand', async (importOriginal) => {
  const actual = await importOriginal<typeof import('zustand')>();
  const wrap =
    (make: (creator: StateCreator<unknown>) => unknown) => (creator?: StateCreator<unknown>) =>
      creator === undefined
        ? (later: StateCreator<unknown>) => make(guarded(later))
        : make(guarded(creator));
  return { ...actual, create: wrap(actual.create), createStore: wrap(actual.createStore) };
});

beforeEach(resetGuard);

afterEach(() => {
  const faults = takeFaults();
  if (faults.length > 0) throw new Error(faults.join('\n'));
});
