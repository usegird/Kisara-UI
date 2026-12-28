// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { ComfyConnectDialog } from '@/components/comfy/dialogs/ComfyConnectDialog';
import { ComfyTargetContext } from '@/hooks/comfy/use-comfy-target';
import { useComfyConnectDialogStore } from '@/store/use-comfy-connect-dialog-store';
import { useConnectionStore } from '@/store/use-connection-store';
import { useSettingsStore } from '@/store/use-settings-store';
import { useSidePanelStore } from '@/store/use-side-panel-store';

import { LEAK_ALLOWANCE, LEAK_ROUNDS, leakWatch } from '../helpers/leak';
import { separateTargetStores } from '../helpers/targets';

const NAME = 'ComfyUI に接続する';

beforeEach(() => {
  useSettingsStore.setState({ baseUrl: '', chatSidebarWidth: 240 });
  useConnectionStore.of('').getState().reset();
  useConnectionStore.of('').setState({ probe: () => Promise.resolve(false) });
  useComfyConnectDialogStore.setState({
    requested: false,
    dismissed: false,
    autoTried: false,
    dismissedOn: null,
    dismissedTargets: [],
  });
});

afterEach(() => {
  cleanup();
  separateTargetStores(false);
});

describe('自動で出す', () => {
  it('起動時の自動接続を試すまでは出さず、試した後でつないでいなければ出す', () => {
    render(<ComfyConnectDialog auto pinned={false} covered={false} listShown={false} tabId="t1" />);
    expect(screen.queryByRole('dialog', { name: NAME })).toBeNull();
    act(() => useComfyConnectDialogStore.getState().markAutoTried());
    expect(screen.getByRole('dialog', { name: NAME })).toBeTruthy();
  });

  it('本体を暗くする幕は、LLM ペインを出している間だけペインの後ろに回す', () => {
    useComfyConnectDialogStore.setState({ autoTried: true });
    render(<ComfyConnectDialog auto pinned={false} covered={false} listShown={false} tabId="t1" />);
    const layer = (): string =>
      /z-\d+/.exec(document.querySelector('[data-connect-scrim]')?.className ?? '')?.[0] ?? '';
    expect(layer()).toBe('z-50');
    act(() => useSidePanelStore.setState({ chatOpen: true }));
    expect(layer()).toBe('z-20');
    act(() => useSidePanelStore.setState({ chatOpen: false, chatSlide: null }));
    expect(layer()).toBe('z-50');
  });

  it('つないでいる途中・つながっている・つなぎ直しで未接続にしている間は出さない', () => {
    useComfyConnectDialogStore.setState({ autoTried: true });
    useConnectionStore.of('').setState({ status: 'connecting' });
    const { rerender } = render(
      <ComfyConnectDialog auto pinned={false} covered={false} listShown={false} tabId="t1" />,
    );
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => useConnectionStore.of('').setState({ status: 'connected' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => useConnectionStore.of('').getState().pause());
    rerender(
      <ComfyConnectDialog auto pinned={false} covered={false} listShown={false} tabId="t1" />,
    );
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('張り直しを諦めて未接続に落ちたときは、自動では出さない', () => {
    useComfyConnectDialogStore.setState({ autoTried: true });
    useConnectionStore.of('').setState({ status: 'disconnected', socketTimeout: 'retries' });
    render(<ComfyConnectDialog auto pinned={false} covered={false} listShown={false} tabId="t1" />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('閉じたら、つないでいなくても自動では出さない。自動で出さない画面（画像のタブ）でも出さない', async () => {
    useComfyConnectDialogStore.setState({ autoTried: true });
    useConnectionStore.of('').setState({ status: 'failed' });
    const { rerender } = render(
      <ComfyConnectDialog auto pinned={false} covered={false} listShown={false} tabId="t1" />,
    );
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(useComfyConnectDialogStore.getState().dismissed).toBe(true);

    useComfyConnectDialogStore.setState({ dismissed: false });
    rerender(
      <ComfyConnectDialog
        auto={false}
        pinned={false}
        covered={false}
        listShown={false}
        tabId="t1"
      />,
    );
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('タブの内側に出す', () => {
  it('焦点を閉じ込めず、画面全体ではなくタブの本体だけを暗くし、暗くした所を押すと閉じる', async () => {
    useComfyConnectDialogStore.setState({ autoTried: true });
    useConnectionStore.of('').setState({ status: 'failed' });
    const { container } = render(
      <div data-testid="tab-body">
        <ComfyConnectDialog auto pinned={false} covered={false} listShown={false} tabId="t1" />
      </div>,
    );
    expect(screen.getByRole('dialog', { name: NAME })).toBeTruthy();
    expect(document.querySelector('[data-dialog-backdrop]')).toBeNull();
    const scrim = container.querySelector<HTMLElement>('[data-connect-scrim]');
    expect(scrim?.parentElement).toBe(screen.getByTestId('tab-body'));

    fireEvent.click(scrim as HTMLElement);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(container.querySelector('[data-connect-scrim]')).toBeNull();
  });
});

describe('閉じたかは接続先ごと', () => {
  const A = 'http://127.0.0.1:1';
  const B = 'http://127.0.0.1:2';
  function dialogOn(target: string): React.ReactElement {
    return (
      <ComfyTargetContext value={target}>
        <ComfyConnectDialog auto pinned={false} covered={false} listShown={false} tabId="t1" />
      </ComfyTargetContext>
    );
  }

  it('閉じた接続先のタブでは出さず、別のつながっていない接続先のタブではまた出す', async () => {
    separateTargetStores(true);
    useComfyConnectDialogStore.setState({ autoTried: true });
    useConnectionStore.of(A).setState({ status: 'failed' });
    useConnectionStore.of(B).setState({ status: 'failed' });
    const { rerender } = render(dialogOn(A));
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    rerender(dialogOn(B));
    expect(screen.getByRole('dialog', { name: NAME })).toBeTruthy();
    rerender(dialogOn(A));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('タブの接続先がつながっていれば出さない', () => {
    separateTargetStores(true);
    useComfyConnectDialogStore.setState({ autoTried: true });
    useConnectionStore.of(A).setState({ status: 'connected' });
    render(dialogOn(A));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('ワークフローを開いていないタブ', () => {
  it('外を触れるよう暗くしない。× や Esc で閉じたら出さない', async () => {
    useComfyConnectDialogStore.setState({ autoTried: true });
    useConnectionStore.of('').setState({ status: 'failed' });
    render(<ComfyConnectDialog auto pinned covered={false} listShown={false} tabId="t1" />);
    expect(document.querySelector('[data-dialog-backdrop]')).toBeNull();
    expect(document.querySelector('[data-connect-scrim]')).toBeNull();

    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(useComfyConnectDialogStore.getState().dismissed).toBe(true);
  });

  it('閉じたタブでだけ出さず、ほかのワークフローを開いていないタブではまた出す', async () => {
    useComfyConnectDialogStore.setState({ autoTried: true });
    useConnectionStore.of('').setState({ status: 'failed' });
    const { rerender } = render(
      <ComfyConnectDialog auto pinned covered={false} listShown={false} tabId="t1" />,
    );
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    rerender(<ComfyConnectDialog auto pinned covered={false} listShown={false} tabId="t2" />);
    expect(screen.getByRole('dialog', { name: NAME })).toBeTruthy();
    rerender(
      <ComfyConnectDialog auto pinned={false} covered={false} listShown={false} tabId="t3" />,
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('つながったら下ろす', async () => {
    useComfyConnectDialogStore.setState({ autoTried: true });
    useConnectionStore.of('').setState({ status: 'failed' });
    render(<ComfyConnectDialog auto pinned covered={false} listShown={false} tabId="t1" />);
    expect(screen.getByRole('dialog', { name: NAME })).toBeTruthy();
    act(() => useConnectionStore.of('').setState({ status: 'connected' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('テンプレートを選ぶダイアログを開いている間は引っ込め、閉じたらまた出す', () => {
    useComfyConnectDialogStore.setState({ autoTried: true });
    useConnectionStore.of('').setState({ status: 'failed' });
    const { rerender } = render(
      <ComfyConnectDialog auto pinned covered listShown={false} tabId="t1" />,
    );
    expect(screen.queryByRole('dialog')).toBeNull();
    rerender(<ComfyConnectDialog auto pinned covered={false} listShown={false} tabId="t1" />);
    expect(screen.getByRole('dialog', { name: NAME })).toBeTruthy();
  });

  it('ワークフローの一覧に重なる幅なら一覧を優先して出さず、重ならない幅なら出す', () => {
    useComfyConnectDialogStore.setState({ autoTried: true });
    useConnectionStore.of('').setState({ status: 'failed' });
    useSettingsStore.setState({ chatSidebarWidth: 300 });
    const { rerender } = render(
      <ComfyConnectDialog auto pinned covered={false} listShown tabId="t1" />,
    );
    expect(screen.queryByRole('dialog')).toBeNull();

    act(() => {
      useSettingsStore.setState({ chatSidebarWidth: 200 });
    });
    rerender(<ComfyConnectDialog auto pinned covered={false} listShown tabId="t1" />);
    expect(screen.getByRole('dialog', { name: NAME })).toBeTruthy();
  });
});

describe('再接続で出す', () => {
  it('つながっていても、自動で出さない画面でも出し、つながったと知らされたら下ろす', async () => {
    useConnectionStore.of('').setState({ status: 'connected' });
    render(
      <ComfyConnectDialog
        auto={false}
        pinned={false}
        covered={false}
        listShown={false}
        tabId="t1"
      />,
    );
    act(() => useComfyConnectDialogStore.getState().open());
    expect(screen.getByRole('dialog', { name: NAME })).toBeTruthy();
    act(() => useComfyConnectDialogStore.getState().connected());
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });
});

describe('漏れ', () => {
  it('出して閉じるのを繰り返しても、閉じた中身を残さない', async () => {
    const leak = leakWatch();
    render(
      <ComfyConnectDialog
        auto={false}
        pinned={false}
        covered={false}
        listShown={false}
        tabId="t1"
      />,
    );
    for (let round = 0; round < LEAK_ROUNDS; round += 1) {
      act(() => useComfyConnectDialogStore.getState().open());
      leak.watch(await screen.findByRole('dialog'));
      act(() => useComfyConnectDialogStore.getState().close());
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    }
    expect(await leak.survivors()).toBeLessThanOrEqual(LEAK_ALLOWANCE);
  });
});
