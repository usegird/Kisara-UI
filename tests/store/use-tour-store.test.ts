import { beforeEach, describe, expect, it } from 'vitest';

import { useTourStore, type TourDefinition } from '@/store/use-tour-store';

const TOUR: TourDefinition = {
  id: 'sample',
  steps: [
    { target: 'a', body: 'common.ok' },
    { target: 'b', body: 'common.cancel' },
  ],
};

beforeEach(() => {
  useTourStore.getState().end();
});

describe('useTourStore', () => {
  it('始めると 1 段目から、ボタンで移った扱いになる', () => {
    useTourStore.getState().start(TOUR);
    const state = useTourStore.getState();
    expect(state.tour?.id).toBe('sample');
    expect(state.index).toBe(0);
    expect(state.entry).toBe('button');
  });

  it('次へは経緯を持って進み、最後の段の次へで終える', () => {
    useTourStore.getState().start(TOUR);
    useTourStore.getState().next('target');
    expect(useTourStore.getState().index).toBe(1);
    expect(useTourStore.getState().entry).toBe('target');
    useTourStore.getState().next('button');
    expect(useTourStore.getState().tour).toBeNull();
  });

  it('戻るは 1 段目で止まる', () => {
    useTourStore.getState().start(TOUR);
    useTourStore.getState().back();
    expect(useTourStore.getState().index).toBe(0);
    useTourStore.getState().next('button');
    useTourStore.getState().back();
    expect(useTourStore.getState().index).toBe(0);
  });

  it('動いている間に始め直すと 1 段目へ戻し、始めた回数を増やす', () => {
    useTourStore.getState().start(TOUR);
    useTourStore.getState().next('button');
    const run = useTourStore.getState().run;
    useTourStore.getState().start({ ...TOUR, id: 'other' });
    expect(useTourStore.getState().tour?.id).toBe('other');
    expect(useTourStore.getState().index).toBe(0);
    expect(useTourStore.getState().run).toBe(run + 1);
  });

  it('動いていないときの次へは何もしない', () => {
    useTourStore.getState().next('button');
    expect(useTourStore.getState().tour).toBeNull();
  });
});
