import { useRef } from 'react';

import { guardPress } from '@/lib/press-guard';

export type PlaceCheck =
  { readonly ok: true; readonly value: string } | { readonly ok: false; readonly notice: string };

export type CheckPlace = (value: string) => Promise<PlaceCheck> | null;

interface CheckedPlaceOptions {
  readonly onPlace: (value: string) => void;
  readonly close: () => void;
  readonly checkPlace: CheckPlace | undefined;
  readonly refuse: (text: string) => void;
}

interface CheckedPlace {
  readonly place: (value: string) => void;
  readonly cancel: () => void;
}

export function useCheckedPlace({
  onPlace,
  close,
  checkPlace,
  refuse,
}: CheckedPlaceOptions): CheckedPlace {
  const latest = useRef(0);
  const cancel = (): void => {
    latest.current += 1;
  };
  const commit = (value: string): void => {
    onPlace(value);
    close();
  };
  const placeChecked = (value: string, check: CheckPlace): void => {
    cancel();
    const mine = latest.current;
    const pending = check(value);
    if (pending === null) {
      commit(value);
      return;
    }
    void pending.then((result) => {
      if (mine !== latest.current) return;
      if (result.ok) commit(result.value);
      else refuse(result.notice);
    });
  };
  const place = (value: string): void => {
    if (checkPlace !== undefined && value !== '') {
      guardPress(`image-place:${value}`, placeChecked)(value, checkPlace);
      return;
    }
    cancel();
    commit(value);
  };
  return { place, cancel };
}
