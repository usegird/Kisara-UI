import { create } from 'zustand';

import type { MissingBypassPlan } from '@/graph/missing-node-bypass';

interface MissingBypassState {
  readonly question: MissingBypassPlan | null;
  readonly ask: (plan: MissingBypassPlan) => Promise<boolean>;
  readonly answer: (accepted: boolean) => void;
}

let pending: ((accepted: boolean) => void) | null = null;

export const useMissingBypassStore = create<MissingBypassState>()((set) => ({
  question: null,
  ask: (plan) => {
    pending?.(false);
    set({ question: plan });
    return new Promise<boolean>((resolve) => {
      pending = resolve;
    });
  },
  answer: (accepted) => {
    const resolve = pending;
    pending = null;
    set({ question: null });
    resolve?.(accepted);
  },
}));
