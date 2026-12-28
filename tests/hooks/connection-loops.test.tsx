// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ComfyBackground } from '@/components/comfy/ComfyBackground';
import { useComfyConnection } from '@/hooks/comfy/use-comfy-connection';
import { useModelFiles } from '@/hooks/flow/use-model-files';
import {
  installComfyReachability,
  selectReachable,
  useConnectionStore,
} from '@/store/use-connection-store';
import { useModelFilesStore } from '@/store/use-model-files-store';
import { useQueueStore } from '@/store/use-queue-store';
import { useRunHistoryStore } from '@/store/use-run-history-store';
import { useSettingsStore } from '@/store/use-settings-store';

import { installComfySim, type ComfySim } from '../helpers/comfy-sim';
import { resetTabComfyUrls } from '../helpers/targets';

const BASE_URL = 'http://comfy.test';
const SECOND_MS = 1_000;
const MINUTE_MS = 60 * SECOND_MS;
const RUN_MS = 10 * MINUTE_MS;
const QUIET_MS = 5 * MINUTE_MS;
const MAX_SOCKETS_TO_GIVE_UP = 11;

let sim: ComfySim;

function Harness(): React.ReactElement {
  useComfyConnection();
  useModelFiles(true);
  return <ComfyBackground />;
}

async function run(ms: number): Promise<void> {
  for (let passed = 0; passed < ms; passed += SECOND_MS) {
    await act(() => vi.advanceTimersByTimeAsync(SECOND_MS));
  }
}

async function expectQuiet(): Promise<void> {
  const requests = sim.totalRequests();
  const sockets = sim.socketsOpened();
  await run(QUIET_MS);
  expect(sim.totalRequests() - requests).toBe(0);
  expect(sim.socketsOpened() - sockets).toBe(0);
}

beforeEach(() => {
  vi.useFakeTimers();
  sim = installComfySim();
  installComfyReachability();
  useConnectionStore.of('').getState().reset();
  useModelFilesStore.of('').getState().clear();
  useQueueStore.of('').getState().clear();
  useRunHistoryStore.of('').getState().clear();
  useSettingsStore.setState({ baseUrl: BASE_URL, clientId: 'client' });
  resetTabComfyUrls();
});

afterEach(() => {
  cleanup();
  sim.restore();
  vi.clearAllTimers();
  vi.useRealTimers();
  useConnectionStore.of('').getState().reset();
});

describe('接続まわりの輪が止まる', () => {
  it('何も壊れていなければ、つないだ後は口を 1 回だけ張り、要求も止む', async () => {
    render(<Harness />);
    await run(RUN_MS);
    expect(selectReachable(useConnectionStore.of('').getState())).toBe(true);
    expect(sim.socketsOpened()).toBe(1);
    await expectQuiet();
  });

  it('ComfyUI が止まったままなら、張り直しを諦めて未接続に落ち、そこで止む', async () => {
    render(<Harness />);
    await run(10 * SECOND_MS);
    sim.state.up = false;
    sim.dropSockets();
    await run(RUN_MS);
    const state = useConnectionStore.of('').getState();
    expect(state.status).toBe('disconnected');
    expect(state.socketTimeout).toBe('retries');
    expect(sim.socketsOpened()).toBeLessThanOrEqual(MAX_SOCKETS_TO_GIVE_UP + 1);
    await expectQuiet();
  });

  it('ComfyUI が再起動したら張り直して戻り、そこで止む', async () => {
    render(<Harness />);
    await run(10 * SECOND_MS);
    sim.state.up = false;
    sim.dropSockets();
    await run(5 * SECOND_MS);
    sim.state.up = true;
    await run(RUN_MS);
    expect(selectReachable(useConnectionStore.of('').getState())).toBe(true);
    expect(sim.socketsOpened()).toBeLessThanOrEqual(MAX_SOCKETS_TO_GIVE_UP + 1);
    await expectQuiet();
  });

  it('1 つの経路だけが接続を切られても、生きている口を落とさず、そこで止む', async () => {
    sim.state.brokenPaths.add('/experiment/models');
    render(<Harness />);
    await run(RUN_MS);
    expect(sim.socketsOpened()).toBe(1);
    expect(useConnectionStore.of('').getState().status).toBe('connected');
    await expectQuiet();
  });

  it('1 つの経路だけが応答しなくても（時間切れ）、生きている口を落とさず、そこで止む', async () => {
    sim.state.stalledPaths.add('/experiment/models');
    render(<Harness />);
    await run(RUN_MS);
    expect(sim.socketsOpened()).toBe(1);
    await expectQuiet();
  });

  it('口が開いたまま ComfyUI が消えても、次の要求の失敗で気づいて諦め、そこで止む', async () => {
    render(<Harness />);
    await run(10 * SECOND_MS);
    sim.state.up = false;
    await act(() => useModelFilesStore.of('').getState().refresh(BASE_URL, 'loras'));
    await run(RUN_MS);
    expect(useConnectionStore.of('').getState().status).toBe('disconnected');
    expect(sim.socketsOpened()).toBeLessThanOrEqual(MAX_SOCKETS_TO_GIVE_UP + 1);
    await expectQuiet();
  });
});
