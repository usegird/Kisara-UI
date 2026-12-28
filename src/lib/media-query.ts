export const NARROW_SCREEN_QUERY = '(max-width: 767.98px)';

export const CHAT_LIST_DRAWER_QUERY = '(max-width: 959.98px)';

export const FULL_DIALOG_QUERY = '(max-width: 639.98px)';

export const COARSE_POINTER_QUERY = '(pointer: coarse)';

export function mediaQueryList(query: string): MediaQueryList | null {
  return typeof window === 'undefined' || typeof window.matchMedia !== 'function'
    ? null
    : window.matchMedia(query);
}

export function matchesMedia(query: string): boolean {
  return mediaQueryList(query)?.matches ?? false;
}
