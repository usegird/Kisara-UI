import { vi } from 'vitest';

export interface ComfySimState {
  up: boolean;
  readonly brokenPaths: Set<string>;
  readonly stalledPaths: Set<string>;
}

export interface ComfySim {
  readonly state: ComfySimState;
  readonly requests: Map<string, number>;
  readonly totalRequests: () => number;
  readonly socketsOpened: () => number;
  readonly dropSockets: () => void;
  readonly restore: () => void;
}

const EMPTY_QUEUE = { queue_running: [], queue_pending: [] };

class FakeSocket {
  static readonly live = new Set<FakeSocket>();
  static sim: ComfySimState | null = null;
  static opened = 0;

  onopen: (() => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onmessage: ((event: MessageEvent<unknown>) => void) | null = null;
  private closed = false;

  constructor(_url: string) {
    FakeSocket.opened += 1;
    setTimeout(() => {
      if (this.closed) return;
      if (FakeSocket.sim?.up === true) {
        FakeSocket.live.add(this);
        this.onopen?.();
        return;
      }
      this.fail();
    }, 0);
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    FakeSocket.live.delete(this);
    this.onclose?.();
  }

  fail(): void {
    if (this.closed) return;
    this.onerror?.();
    this.close();
  }
}

function matches(paths: ReadonlySet<string>, path: string): boolean {
  return [...paths].some((prefix) => path.startsWith(prefix));
}

function bodyOf(path: string): unknown {
  if (path.startsWith('/queue')) return EMPTY_QUEUE;
  if (path.startsWith('/experiment/models') || path.startsWith('/userdata')) return [];
  return {};
}

function stall(signal: AbortSignal | null | undefined): Promise<Response> {
  return new Promise((_resolve, reject) => {
    signal?.addEventListener(
      'abort',
      () => {
        const reason: unknown = signal.reason;
        reject(reason instanceof Error ? reason : new DOMException('aborted', 'AbortError'));
      },
      { once: true },
    );
  });
}

export function installComfySim(): ComfySim {
  const state: ComfySimState = { up: true, brokenPaths: new Set(), stalledPaths: new Set() };
  const requests = new Map<string, number>();
  FakeSocket.sim = state;
  FakeSocket.opened = 0;
  FakeSocket.live.clear();

  const fetchStub = vi.fn((input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = input instanceof Request ? input.url : input instanceof URL ? input.href : input;
    const path = new URL(url).pathname;
    requests.set(path, (requests.get(path) ?? 0) + 1);
    if (!state.up || matches(state.brokenPaths, path)) {
      return Promise.reject(new TypeError('Failed to fetch'));
    }
    if (matches(state.stalledPaths, path)) return stall(init?.signal);
    return Promise.resolve(
      new Response(JSON.stringify(bodyOf(path)), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
  });
  vi.stubGlobal('fetch', fetchStub);
  vi.stubGlobal('WebSocket', FakeSocket);

  return {
    state,
    requests,
    totalRequests: () => [...requests.values()].reduce((sum, count) => sum + count, 0),
    socketsOpened: () => FakeSocket.opened,
    dropSockets: () => {
      for (const socket of [...FakeSocket.live]) socket.fail();
    },
    restore: () => {
      FakeSocket.sim = null;
      FakeSocket.live.clear();
      vi.unstubAllGlobals();
    },
  };
}
