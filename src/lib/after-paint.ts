export interface AfterPaint {
  frame: number | null;
  timer: ReturnType<typeof setTimeout> | null;
}

export function scheduleAfterPaint(run: () => void): AfterPaint {
  const handle: AfterPaint = { frame: null, timer: null };
  if (typeof requestAnimationFrame !== 'function') {
    handle.timer = setTimeout(run, 0);
    return handle;
  }
  handle.frame = requestAnimationFrame(() => {
    handle.frame = null;
    handle.timer = setTimeout(run, 0);
  });
  return handle;
}

export function cancelAfterPaint(handle: AfterPaint | null): void {
  if (handle === null) return;
  if (handle.frame !== null) cancelAnimationFrame(handle.frame);
  if (handle.timer !== null) clearTimeout(handle.timer);
}
