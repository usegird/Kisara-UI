const RELEASE_EVENTS = {
  mouse: ['mouseup'],
  pointer: ['pointerup', 'pointercancel'],
  touch: ['touchend', 'touchcancel'],
} as const;

const CANCEL_KEY = 'Escape';

type PointerKind = keyof typeof RELEASE_EVENTS;

export function watchDragRelease(activator: Event, onLost: () => void): () => void {
  const kind = pointerKindOf(activator);
  if (kind === null) return () => undefined;

  let timer: ReturnType<typeof setTimeout> | undefined;
  const lost = (): void => {
    stop();
    onLost();
  };
  const check = (): void => {
    clearTimeout(timer);
    timer = setTimeout(lost, 0);
  };
  const onKey = (event: KeyboardEvent): void => {
    if (event.key === CANCEL_KEY) check();
  };
  const onHidden = (): void => {
    if (document.visibilityState === 'hidden') check();
  };

  const stop = (): void => {
    clearTimeout(timer);
    for (const name of RELEASE_EVENTS[kind]) window.removeEventListener(name, check, true);
    window.removeEventListener('keydown', onKey, true);
    document.removeEventListener('visibilitychange', onHidden);
  };

  for (const name of RELEASE_EVENTS[kind]) window.addEventListener(name, check, true);
  window.addEventListener('keydown', onKey, true);
  document.addEventListener('visibilitychange', onHidden);
  return stop;
}

function pointerKindOf(activator: Event): PointerKind | null {
  if (typeof PointerEvent !== 'undefined' && activator instanceof PointerEvent) return 'pointer';
  if (typeof TouchEvent !== 'undefined' && activator instanceof TouchEvent) return 'touch';
  if (activator instanceof MouseEvent) return 'mouse';
  return null;
}
