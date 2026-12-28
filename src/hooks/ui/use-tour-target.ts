import { useEffect, useState } from 'react';

import { findTourTarget as findTarget } from '@/lib/tour-target';

export function useTourTarget(name: string): HTMLElement | null {
  const [element, setElement] = useState(() => findTarget(name));

  useEffect(() => {
    let frame = 0;
    const update = (): void => {
      frame = 0;
      setElement(findTarget(name));
    };
    update();
    const observer = new MutationObserver(() => {
      if (frame === 0) frame = globalThis.requestAnimationFrame(update);
    });
    observer.observe(globalThis.document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['data-tour'],
    });
    return () => {
      observer.disconnect();
      if (frame !== 0) globalThis.cancelAnimationFrame(frame);
    };
  }, [name]);

  return element;
}
