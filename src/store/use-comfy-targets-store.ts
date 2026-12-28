import { create } from 'zustand';

import { trimBaseUrl } from '@/lib/url-history';

interface ComfyTargetsState {
  readonly urls: readonly string[];
  readonly ensure: (url: string) => void;
}

export const useComfyTargetsStore = create<ComfyTargetsState>()((set, get) => ({
  urls: [],
  ensure: (url) => {
    const key = targetKeyOf(url);
    if (key.length === 0 || get().urls.includes(key)) return;
    set((state) => ({ urls: [...state.urls, key] }));
  },
}));

export function targetKeyOf(url: string): string {
  return trimBaseUrl(url);
}
