// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { RunReportPanel } from '@/components/comfy/queue/RunReportPanel';
import { useRevealRequest } from '@/hooks/run/use-reveal-request';
import { comfyPort, installComfyPort } from '@/store/ports/comfy-port';
import { useConnectionStore } from '@/store/use-connection-store';
import { useExecutionStore } from '@/store/use-execution-store';
import { forgetModelSources } from '@/store/use-model-sources-store';
import { useQueueStore } from '@/store/use-queue-store';
import { useRunReportStore } from '@/store/use-run-report-store';
import { useSettingsStore } from '@/store/use-settings-store';
import { useTabsStore } from '@/store/use-tabs-store';

import { historyEntry, TEST_SESSION } from '../helpers/queue';

const FAILED = { kind: 'error', line: 'CUDA out of memory', nodeId: '7' } as const;

beforeEach(() => {
  useTabsStore.setState({
    tabs: [{ id: 'w', kind: 'workflow', comfyUrl: '', runSession: TEST_SESSION }],
    activeId: 'w',
    pastSessions: [],
  });
});

afterEach(() => {
  cleanup();
  useQueueStore.of('').getState().clear();
  useExecutionStore.of('').getState().reset();
  useRunReportStore.getState().begin(useTabsStore.getState().activeId, []);
  useRunReportStore.getState().clearReveal();
});

describe('エラーのタブ', () => {
  it('読み込み直した後も、開いているタブのセッションの最後の失敗を履歴から出す', () => {
    useQueueStore.of('').setState({ history: [historyEntry('a', 1, { success: false, error: FAILED })] });
    render(<RunReportPanel />);

    expect(screen.getByText('CUDA out of memory')).toBeDefined();
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
  });

  it('× で閉じると、その件を出さない。次に実行すると戻る', () => {
    useQueueStore.of('').setState({ history: [historyEntry('a', 1, { success: false, error: FAILED })] });
    render(<RunReportPanel />);

    fireEvent.click(screen.getByRole('button', { name: '閉じる' }));
    expect(screen.queryByText('CUDA out of memory')).toBeNull();
    expect(screen.getByText('問題はありません')).toBeDefined();

    act(() => useRunReportStore.getState().begin(useTabsStore.getState().activeId, []));
    expect(screen.getByText('CUDA out of memory')).toBeDefined();
  });

  it('ノード名を押したときだけそのカードへ送る頼みを出す（カードの文・× では出さない）', () => {
    useQueueStore.of('').setState({ history: [historyEntry('a', 1, { success: false, error: FAILED })] });
    render(<RunReportPanel />);

    fireEvent.click(screen.getByText('CUDA out of memory'));
    expect(useRunReportStore.getState().reveal).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: '#7 へ移動' }));
    expect(useRunReportStore.getState().reveal?.cardId).toBe(7);
    act(() => useRunReportStore.getState().clearReveal());

    fireEvent.click(screen.getByRole('button', { name: '閉じる' }));
    expect(useRunReportStore.getState().reveal).toBeNull();
  });

  it('頼まれたらカードの列を送り、頼みを外す', () => {
    const revealCard = vi.fn();
    renderHook(() => useRevealRequest(revealCard, new Set()));

    act(() => useRunReportStore.getState().requestReveal(7));
    expect(revealCard).toHaveBeenCalledExactlyOnceWith(7);
    expect(useRunReportStore.getState().reveal).toBeNull();
  });

  it('実行の失敗が届いたら失敗したカードへ 1 回だけ送り、作り直しても送り直さない', () => {
    const revealCard = vi.fn();
    const first = renderHook(() => useRevealRequest(revealCard, new Set()));
    act(() => {
      useExecutionStore.of('').getState().clearForSubmit('w');
      useExecutionStore.of('').getState().fail({ node: '7', message: 'boom' });
    });
    expect(revealCard).toHaveBeenCalledExactlyOnceWith(7);

    first.unmount();
    renderHook(() => useRevealRequest(revealCard, new Set()));
    expect(revealCard).toHaveBeenCalledOnce();
  });

  it('断られたときは、全体の理由とノードの理由を 1 件ずつカードにする', () => {
    useRunReportStore
      .getState()
      .reject(useTabsStore.getState().activeId, { reason: 'bad', nodes: { '7': ['x', 'y'] } });
    render(<RunReportPanel />);

    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    expect(screen.getAllByRole('button', { name: '閉じる' })).toHaveLength(3);
  });

  it('ほかのタブから投げた実行の失敗と断られた理由は、選んでいるタブに出さず、カードへも送らない', () => {
    const revealCard = vi.fn();
    renderHook(() => useRevealRequest(revealCard, new Set()));
    act(() => {
      useRunReportStore.getState().reject('other', { reason: 'bad', nodes: {} });
      useExecutionStore.of('').getState().clearForSubmit('other');
      useExecutionStore.of('').getState().fail({ node: '7', message: 'boom' });
    });
    render(<RunReportPanel />);

    expect(screen.queryByText('boom')).toBeNull();
    expect(screen.queryByText('bad')).toBeNull();
    expect(revealCard).not.toHaveBeenCalled();
  });

  it('断られたモデルの取得先がワークフローに無ければ、Manager の一覧から推定したと添えて出す', async () => {
    const port = comfyPort();
    const sdxl = {
      filename: 'sd_xl_base_1.0.safetensors',
      url: 'https://huggingface.co/s/x/resolve/main/sd_xl_base_1.0.safetensors',
      savePath: 'checkpoints/SDXL',
      type: 'checkpoint',
    };
    installComfyPort({
      ...port,
      manager: { ...port.manager, fetchModels: () => Promise.resolve([sdxl]) },
    });
    forgetModelSources();
    useSettingsStore.setState({ baseUrl: 'http://127.0.0.1:8188' });
    useConnectionStore.of('').setState({ status: 'connected' });
    useRunReportStore.getState().reject('w', {
      reason: 'bad',
      nodes: { '4': ["Value not in list: ckpt_name: 'sd_xl_base_1.0.safetensors' not in (list)"] },
    });
    render(<RunReportPanel />);

    expect(await screen.findByText('ComfyUI-Manager の一覧から推定')).toBeDefined();
    expect(screen.getByText('置き場: models/checkpoints/')).toBeDefined();

    installComfyPort(port);
    forgetModelSources();
    useSettingsStore.setState({ baseUrl: '' });
    useConnectionStore.of('').getState().reset();
  });
});
