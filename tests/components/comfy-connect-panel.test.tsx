// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ComfyConnectPanel } from '@/components/comfy/dialogs/ComfyConnectPanel';
import { useComfyConnection } from '@/hooks/comfy/use-comfy-connection';
import { PRESS_GUARD_MS } from '@/lib/press-guard';
import { useComfyConnectDialogStore } from '@/store/use-comfy-connect-dialog-store';
import { useComfyTargetsStore } from '@/store/use-comfy-targets-store';
import { useConnectionStore } from '@/store/use-connection-store';
import { useExecutionStore } from '@/store/use-execution-store';
import { useSettingsStore } from '@/store/use-settings-store';
import { selectActiveComfyUrl, useTabsStore } from '@/store/use-tabs-store';
import { useTermsStore } from '@/store/use-terms-store';

import { acceptTerms } from '../helpers/connection';
import { resetTabComfyUrls, separateTargetStores } from '../helpers/targets';

const BASE_URL = 'http://127.0.0.1:8188';
function show(): void {
  render(<ComfyConnectPanel />);
}

beforeEach(() => {
  resetTabComfyUrls();
  useSettingsStore.setState({ baseUrl: BASE_URL });
  useConnectionStore.of('').getState().reset();
  useConnectionStore.of('').setState({ probe: () => Promise.resolve(false) });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  separateTargetStores(false);
});

describe('接続の案内', () => {
  it('応答が無いときは、接続先の名前を挙げて確かめることを示す', () => {
    useConnectionStore.of('').setState({
      status: 'failed',
      diagnosis: { code: 'down', targetUrl: `${BASE_URL}/features` },
    });
    show();

    useSettingsStore.setState({ baseUrl: 'http://example.test:1' });
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain(`${BASE_URL}/features が応答しません`);
    expect(alert.textContent).toContain('起動済みであることや、URL やポートに誤りがないか');
  });

  it('失敗していなければ案内を出さない', () => {
    show();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('末尾に起動オプションのリスクの解説を閉じて置く', () => {
    show();
    const summary = screen.getByText('セキュリティの注意');
    const details = summary.closest('details');
    expect(details?.open).toBe(false);
    expect(details?.querySelectorAll('li')).toHaveLength(6);
    expect(details?.textContent).toContain('--listen');
  });
});

describe('接続のボタン', () => {
  it('つながっている接続先のままなら押せず、URL を変えたら押せる。元の URL に戻したらまた押せない', () => {
    show();
    expect(screen.getByRole('button', { name: '接続' })).toBeTruthy();
    cleanup();

    useConnectionStore.of('').setState({ status: 'failed' });
    show();
    expect(screen.getByRole('button', { name: '接続' })).toBeTruthy();
    cleanup();

    useConnectionStore.of('').setState({ status: 'connected', diagnosis: null });
    show();
    const button = (): HTMLButtonElement => screen.getByRole('button', { name: '接続' });
    expect(button().disabled).toBe(true);

    const input = screen.getByLabelText<HTMLInputElement>('接続先 ComfyUI の URL');
    fireEvent.change(input, { target: { value: 'http://127.0.0.1:8190' } });
    expect(button().disabled).toBe(false);
    expect(screen.getByRole('button', { name: '切断' })).toBeTruthy();

    fireEvent.change(input, { target: { value: `${BASE_URL}/` } });
    expect(button().disabled).toBe(true);
  });

  it('状況を出す（つないでいる途中は接続のボタンの右、つながっていれば接続先の行）', () => {
    useConnectionStore.of('').setState({ status: 'connecting' });
    show();
    expect(screen.getByRole('status').textContent).toBe('接続しています…');
    cleanup();

    useConnectionStore.of('').setState({ status: 'connected' });
    show();
    expect(screen.getByRole('status').textContent).toBe('接続済み');
  });
});

describe('押せない間', () => {
  it('つないでいる途中と、つなぎ直しで未接続にしている間は押せない', () => {
    useConnectionStore.of('').setState({ status: 'connecting' });
    show();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: '接続' }).disabled).toBe(true);
    cleanup();

    useConnectionStore.of('').getState().pause();
    show();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: '接続' }).disabled).toBe(true);
  });
});

describe('自動の接続', () => {
  function countProbes(): () => number {
    let probes = 0;
    useConnectionStore.of('').setState({
      probe: () => {
        probes += 1;
        return Promise.resolve(false);
      },
    });
    return () => probes;
  }

  it('案内を開いても、接続先が入っていて同意済みでも自分では試さない', async () => {
    acceptTerms();
    const probes = countProbes();
    show();
    await act(() => Promise.resolve());
    expect(probes()).toBe(0);
  });

  it('開いた時点で接続先が空なら、後から欄に打ち込んでも勝手には試さない', async () => {
    acceptTerms();
    const probes = countProbes();
    useSettingsStore.setState({ baseUrl: '' });
    resetTabComfyUrls();
    renderHook(() => useComfyConnection());
    show();
    const input = screen.getByLabelText<HTMLInputElement>('接続先 ComfyUI の URL');
    await act(() => {
      fireEvent.change(input, { target: { value: BASE_URL } });
      return Promise.resolve();
    });
    expect(probes()).toBe(0);
  });
});

describe('接続先の欄', () => {
  it('打ちかけの値は接続先にせず、接続を押したときにその値でつなぐ', async () => {
    acceptTerms();
    const probed: string[] = [];
    useConnectionStore.of('').setState({
      probe: (url) => {
        probed.push(url);
        return Promise.resolve(false);
      },
    });
    show();
    const input = screen.getByLabelText<HTMLInputElement>('接続先 ComfyUI の URL');

    fireEvent.change(input, { target: { value: 'http://localhost:5174' } });
    expect(input.value).toBe('http://localhost:5174');
    expect(useSettingsStore.getState().baseUrl).toBe(BASE_URL);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '接続' }));
      await Promise.resolve();
    });
    expect(probed).toEqual(['http://localhost:5174']);
    expect(selectActiveComfyUrl(useTabsStore.getState())).toBe('http://localhost:5174');
    expect(useSettingsStore.getState().baseUrl).toBe(BASE_URL);
  });

  it('空のまま接続を押すと、薄く見せている例の接続先へつなぎ、欄にもその値を入れる', async () => {
    acceptTerms();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 10 * PRESS_GUARD_MS);
    useSettingsStore.setState({ baseUrl: '' });
    const probed: string[] = [];
    useConnectionStore.of('').setState({
      probe: (url) => {
        probed.push(url);
        return Promise.resolve(false);
      },
    });
    show();
    const input = screen.getByLabelText<HTMLInputElement>('接続先 ComfyUI の URL');
    expect(input.value).toBe('');
    expect(input.placeholder).toBe(BASE_URL);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '接続' }));
      await Promise.resolve();
    });
    vi.useRealTimers();
    expect(probed).toEqual([BASE_URL]);
    expect(input.value).toBe(BASE_URL);
  });

  it('URL の形でない間は接続を押せない。空なら押せる', () => {
    useSettingsStore.setState({ baseUrl: '' });
    show();
    const input = screen.getByLabelText<HTMLInputElement>('接続先 ComfyUI の URL');
    const button = (): HTMLButtonElement => screen.getByRole('button', { name: '接続' });
    expect(button().disabled).toBe(false);

    fireEvent.change(input, { target: { value: 'http://localhost:5173x' } });
    expect(button().disabled).toBe(true);
    fireEvent.change(input, { target: { value: 'ftp://example.test' } });
    expect(button().disabled).toBe(true);
    fireEvent.change(input, { target: { value: 'http://localhost:5174' } });
    expect(button().disabled).toBe(false);
  });

  it('ほかの所でつなぎ直して接続先が変わったら、打ちかけを捨ててそれに揃える', () => {
    show();
    const input = screen.getByLabelText<HTMLInputElement>('接続先 ComfyUI の URL');
    fireEvent.change(input, { target: { value: 'http://a' } });

    act(() => {
      useSettingsStore.setState({ baseUrl: 'http://b:8188' });
    });
    expect(input.value).toBe('http://b:8188');
  });
});

describe('外部の ComfyUI に接続する注意', () => {
  const REMOTE = 'https://abc-8188.proxy.runpod.net';
  let now = 10_000_000;

  beforeEach(() => {
    now += 60_000;
    vi.spyOn(Date, 'now').mockImplementation(() => now);
    acceptTerms();
    useTermsStore.setState({ comfyRemote: null });
    useComfyConnectDialogStore.setState({ remotePending: null, requested: false });
    useSettingsStore.setState({ baseUrl: REMOTE });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    useTermsStore.setState({ comfyRemote: null });
    useComfyConnectDialogStore.setState({ remotePending: null, requested: false });
  });

  it('私的なアドレスの外へは注意に合意するまでつながず、やめたら合意も残さない', async () => {
    const probe = vi.fn(() => Promise.resolve(false));
    useConnectionStore.of('').setState({ probe });
    show();
    fireEvent.click(screen.getByRole('button', { name: '接続' }));
    await act(() => Promise.resolve());
    expect(probe).not.toHaveBeenCalled();
    expect(screen.getByRole('alertdialog', { name: '外部の ComfyUI に接続する注意' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'やめる' }));
    expect(useTermsStore.getState().comfyRemote).toBeNull();
    expect(probe).not.toHaveBeenCalled();
  });

  it('同意したら日時を残してつなぐ', async () => {
    const probe = vi.fn(() => Promise.resolve(false));
    useConnectionStore.of('').setState({ probe });
    show();
    fireEvent.click(screen.getByRole('button', { name: '接続' }));
    await act(() => Promise.resolve());
    fireEvent.click(screen.getByRole('button', { name: '同意して接続' }));
    expect(useTermsStore.getState().comfyRemote?.acceptedAt).toMatch(/^\d{4}-/);
    await waitFor(() => expect(probe).toHaveBeenCalledWith(REMOTE));
  });

  it('手元の接続先には注意を出さずにつなぐ', async () => {
    useSettingsStore.setState({ baseUrl: BASE_URL });
    const probe = vi.fn(() => Promise.resolve(false));
    useConnectionStore.of('').setState({ probe });
    show();
    fireEvent.click(screen.getByRole('button', { name: '接続' }));
    await waitFor(() => expect(probe).toHaveBeenCalledWith(BASE_URL));
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });
});

describe('つながっている接続先の行', () => {
  beforeEach(() => useExecutionStore.of('').getState().reset());
  afterEach(() => useExecutionStore.of('').getState().reset());

  it('つながっていれば URL と切断を出し、切断すると未接続にして行を消す', () => {
    useConnectionStore.of('').setState({ status: 'connected' });
    useExecutionStore.of('').setState({ status: 'running', promptId: 'p' });
    show();
    expect(screen.getByText(BASE_URL)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: '切断' }));
    const connection = useConnectionStore.of('').getState();
    expect(connection.status).toBe('disconnected');
    expect(connection.socketTimeout).toBe('closed');
    expect(useExecutionStore.of('').getState().status).toBe('unknown');
    expect(screen.queryByRole('button', { name: '切断' })).toBeNull();
    expect(screen.getByLabelText<HTMLInputElement>('接続先 ComfyUI の URL').value).toBe(BASE_URL);
    expect(screen.getByRole('button', { name: '接続' })).toBeTruthy();
  });

  it('つながっていなければ出さない', () => {
    show();
    expect(screen.queryByRole('button', { name: '切断' })).toBeNull();
  });
});

describe('ほかのタブでつながっている接続先', () => {
  const OTHER = 'http://127.0.0.1:8190';

  beforeEach(() => {
    separateTargetStores(true);
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 10 * PRESS_GUARD_MS);
    useComfyTargetsStore.setState({ urls: [BASE_URL, OTHER] });
    useConnectionStore.of(BASE_URL).setState({ status: 'failed' });
  });

  it('選ぶと表示しているタブの接続先をそれに替え、つなぎ直さない', async () => {
    acceptTerms();
    const probe = vi.fn(() => Promise.resolve(true));
    useConnectionStore.of(OTHER).setState({ status: 'connected', probe });
    show();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: OTHER }));
      await Promise.resolve();
    });
    expect(selectActiveComfyUrl(useTabsStore.getState())).toBe(OTHER);
    expect(useConnectionStore.of(OTHER).getState().status).toBe('connected');
    expect(useConnectionStore.of(OTHER).getState().pausing).toBe(false);
    expect(probe).not.toHaveBeenCalled();
    expect(useSettingsStore.getState().baseUrl).toBe(OTHER);
  });

  it('つながっていない接続先は並べない', () => {
    useConnectionStore.of(OTHER).setState({ status: 'failed' });
    show();
    expect(screen.queryByRole('button', { name: OTHER })).toBeNull();
  });

  it('5 つを使い始めた順に並べ、表示しているタブの接続先だけに印を付け、行ごとに切断する', () => {
    const urls = [OTHER, 'http://127.0.0.1:8191', BASE_URL, 'http://127.0.0.1:8192', 'http://a:1'];
    useComfyTargetsStore.setState({ urls });
    for (const url of urls) useConnectionStore.of(url).setState({ status: 'connected' });
    show();
    const rows = (): HTMLElement[] =>
      screen
        .getAllByRole('button', { name: '切断' })
        .map((button) => button.closest('li') as HTMLElement);
    expect(rows().map((row) => row.firstElementChild?.textContent)).toEqual(urls);
    expect(rows().map((row) => row.getAttribute('aria-current'))).toEqual([
      null,
      null,
      'true',
      null,
      null,
    ]);
    expect(screen.queryByRole('button', { name: BASE_URL })).toBeNull();

    fireEvent.click(within(rows()[1] as HTMLElement).getByRole('button', { name: '切断' }));
    expect(useConnectionStore.of('http://127.0.0.1:8191').getState().status).toBe('disconnected');
    expect(useConnectionStore.of(BASE_URL).getState().status).toBe('connected');
    expect(rows()).toHaveLength(4);
  });
});
