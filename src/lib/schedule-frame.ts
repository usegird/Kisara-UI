const FLUSH_FALLBACK_MS = 100;

export function scheduleFrame(callback: () => void): () => void {
  let done = false;
  const run = (): void => {
    if (done) return;
    done = true;
    cancel();
    callback();
  };
  const timer = globalThis.setTimeout(run, FLUSH_FALLBACK_MS);
  const frame =
    typeof globalThis.requestAnimationFrame === 'function'
      ? globalThis.requestAnimationFrame(run)
      : null;
  const cancel = (): void => {
    done = true;
    globalThis.clearTimeout(timer);
    if (frame !== null) globalThis.cancelAnimationFrame(frame);
  };
  return cancel;
}
