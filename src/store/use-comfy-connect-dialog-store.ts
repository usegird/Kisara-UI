import { create } from 'zustand';

import { createConnectDialogFlags, type ConnectDialogFlags } from '@/store/kit/connect-dialog';

interface ComfyConnectDialogState extends ConnectDialogFlags {
  readonly autoTried: boolean;
  readonly remotePending: string | null;
  readonly dismissedOn: string | null;
  readonly dismissedTargets: readonly string[];
  readonly closeOn: (tabId: string, target: string) => void;
  readonly closeFor: (target: string) => void;
  readonly connected: () => void;
  readonly markAutoTried: () => void;
  readonly askRemote: (url: string) => void;
  readonly clearRemote: () => void;
}

export const useComfyConnectDialogStore = create<ComfyConnectDialogState>()((set) => ({
  ...createConnectDialogFlags(set),
  autoTried: false,
  remotePending: null,
  dismissedOn: null,
  dismissedTargets: [],
  closeOn: (tabId, target) =>
    set((state) => ({ ...dismissedAt(state, target), dismissedOn: tabId })),
  closeFor: (target) => set((state) => dismissedAt(state, target)),
  connected: () => set({ requested: false }),
  markAutoTried: () => set({ autoTried: true }),
  askRemote: (url) => set({ requested: true, remotePending: url }),
  clearRemote: () => set({ remotePending: null }),
}));

function dismissedAt(
  state: ComfyConnectDialogState,
  target: string,
): Pick<ComfyConnectDialogState, 'requested' | 'dismissed' | 'dismissedTargets'> {
  const { dismissedTargets } = state;
  return {
    requested: false,
    dismissed: true,
    dismissedTargets: dismissedTargets.includes(target)
      ? dismissedTargets
      : [...dismissedTargets, target],
  };
}
