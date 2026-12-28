import { create } from 'zustand';

interface DiceRollingState {
  readonly rolling: ReadonlySet<string>;
  readonly revealing: ReadonlySet<string>;
  readonly setRolling: (ids: readonly string[], on: boolean) => void;
  readonly setRevealing: (ids: readonly string[], on: boolean) => void;
}

const NONE: ReadonlySet<string> = new Set();

export const useDiceRollingStore = create<DiceRollingState>()((set) => ({
  rolling: NONE,
  revealing: NONE,
  setRolling: (ids, on) => set((state) => ({ rolling: toggled(state.rolling, ids, on) })),
  setRevealing: (ids, on) => set((state) => ({ revealing: toggled(state.revealing, ids, on) })),
}));

function toggled(
  current: ReadonlySet<string>,
  ids: readonly string[],
  on: boolean,
): ReadonlySet<string> {
  const next = new Set(current);
  for (const id of ids) {
    if (on) next.add(id);
    else next.delete(id);
  }
  return next.size === 0 ? NONE : next;
}
