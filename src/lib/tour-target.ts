const WAIT_INTERVAL_MS = 50;

export function findTourTarget(name: string): HTMLElement | null {
  for (const element of globalThis.document.querySelectorAll<HTMLElement>('[data-tour]')) {
    if (element.dataset.tour?.split(' ').includes(name) === true) return element;
  }
  return null;
}

export async function waitForTourTarget(
  name: string,
  timeoutMs: number,
): Promise<HTMLElement | null> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const element = findTourTarget(name);
    if (element !== null || Date.now() >= deadline) return element;
    await new Promise((resolve) => setTimeout(resolve, WAIT_INTERVAL_MS));
  }
}
