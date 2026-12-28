import { useCallback, useSyncExternalStore } from 'react';

import {
  CHAT_LIST_DRAWER_QUERY,
  COARSE_POINTER_QUERY,
  FULL_DIALOG_QUERY,
  matchesMedia,
  mediaQueryList,
  NARROW_SCREEN_QUERY,
} from '@/lib/media-query';
import { subscribeWindowResize } from '@/lib/window-resize';

function useMedia(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = mediaQueryList(query);
      list?.addEventListener('change', onChange);
      return () => list?.removeEventListener('change', onChange);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => matchesMedia(query),
    () => false,
  );
}

export function useNarrowScreen(): boolean {
  return useMedia(NARROW_SCREEN_QUERY);
}

export function useChatListDrawerOnly(): boolean {
  return useMedia(CHAT_LIST_DRAWER_QUERY);
}

export function useFullDialog(): boolean {
  return useMedia(FULL_DIALOG_QUERY);
}

export function useCoarsePointer(): boolean {
  return useMedia(COARSE_POINTER_QUERY);
}

export function useNarrowerThan(width: number): boolean {
  return useSyncExternalStore(
    subscribeWindowResize,
    () => typeof window !== 'undefined' && window.innerWidth < width,
    () => false,
  );
}
