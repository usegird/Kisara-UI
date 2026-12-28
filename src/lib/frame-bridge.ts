const BRIDGED_ID_BASE = 1_073_741_824;

type FrameSource = Pick<Window, 'requestAnimationFrame' | 'cancelAnimationFrame'>;

interface BridgedFrame {
  readonly host: number;
  readonly child: number | null;
}

export function bridgeAnimationFrames(
  child: FrameSource & Pick<Window, 'closed'>,
  host: FrameSource = globalThis,
): () => void {
  const ownRequest = host.requestAnimationFrame;
  const ownCancel = host.cancelAnimationFrame;
  const pending = new Map<number, BridgedFrame>();
  let nextId = BRIDGED_ID_BASE;

  const cancelBoth = (frame: BridgedFrame): void => {
    ownCancel.call(host, frame.host);
    if (frame.child !== null && !child.closed) child.cancelAnimationFrame(frame.child);
  };

  host.requestAnimationFrame = (callback: FrameRequestCallback): number => {
    nextId += 1;
    const id = nextId;
    const run = (time: number): void => {
      const frame = pending.get(id);
      if (frame === undefined) return;
      pending.delete(id);
      cancelBoth(frame);
      callback(time);
    };
    const fromChild = child.closed ? null : child.requestAnimationFrame(run);
    pending.set(id, { host: ownRequest.call(host, run), child: fromChild });
    return id;
  };
  host.cancelAnimationFrame = (id: number): void => {
    const frame = pending.get(id);
    if (frame === undefined) {
      ownCancel.call(host, id);
      return;
    }
    pending.delete(id);
    cancelBoth(frame);
  };

  return () => {
    host.requestAnimationFrame = ownRequest;
    host.cancelAnimationFrame = ownCancel;
  };
}
