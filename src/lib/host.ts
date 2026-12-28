const PRERENDERING_CHANGE = 'prerenderingchange';

export function pageOrigin(): string {
  return typeof globalThis.location === 'undefined' ? '' : globalThis.location.origin;
}

export function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

export function whenShown(doc: Document = document): Promise<void> {
  if (!('prerendering' in doc) || doc.prerendering !== true) return Promise.resolve();
  return new Promise((resolve) => {
    doc.addEventListener(PRERENDERING_CHANGE, () => resolve(), { once: true });
  });
}
