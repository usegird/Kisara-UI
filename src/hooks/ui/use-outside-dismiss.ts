import { useEffect, useRef } from 'react';

type EventPlace = 'outside' | 'dom' | 'portal';

interface OutsideDismissOptions {
  readonly open: boolean;
  readonly onDismiss: () => void;
  readonly escapeInside: boolean;
  readonly ignore?: string | undefined;
}

interface OutsideDismissHandlers {
  readonly onPointerDown: (event: React.SyntheticEvent<HTMLElement>) => void;
  readonly onKeyDown: (event: React.SyntheticEvent<HTMLElement>) => void;
}

export function useOutsideDismiss({
  open,
  onDismiss,
  escapeInside,
  ignore,
}: OutsideDismissOptions): OutsideDismissHandlers {
  const place = useRef<EventPlace>('outside');

  useEffect(() => {
    if (!open) return;
    const reset = (): void => {
      place.current = 'outside';
    };
    const placeNow = (): EventPlace => place.current;
    const onPointer = ({ target }: PointerEvent): void => {
      if (placeNow() !== 'outside') return;
      if (ignore !== undefined && target instanceof Element && target.closest(ignore) !== null) {
        return;
      }
      onDismiss();
    };
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return;
      const at = placeNow();
      if (at === 'outside' || (at === 'dom' && escapeInside)) onDismiss();
    };
    document.addEventListener('pointerdown', reset, true);
    document.addEventListener('keydown', reset, true);
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', reset, true);
      document.removeEventListener('keydown', reset, true);
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, onDismiss, escapeInside, ignore]);

  const mark = (event: React.SyntheticEvent<HTMLElement>): void => {
    const { target, currentTarget } = event;
    place.current = target instanceof Node && currentTarget.contains(target) ? 'dom' : 'portal';
  };
  return { onPointerDown: mark, onKeyDown: mark };
}
