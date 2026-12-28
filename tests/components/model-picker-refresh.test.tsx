// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { WidgetControl } from '@/components/comfy/flow/WidgetControl';
import { CHECKPOINT_FOLDER } from '@/graph/model-files';
import type { NodeRow } from '@/graph/rows';
import { comfyPort, installComfyPort } from '@/store/ports/comfy-port';
import { useModelFilesStore } from '@/store/use-model-files-store';
import { useSettingsStore } from '@/store/use-settings-store';

import { modelFile, modelFolder } from '../helpers/model-files';
import { nodeRow } from '../helpers/views';

const ROW: NodeRow = nodeRow({
  name: 'ckpt_name',
  label: 'ckpt_name',
  type: 'COMBO',
  value: 'a.safetensors',
  options: ['a.safetensors', 'b.safetensors'],
  target: { kind: 'node', nodeId: 1, classType: 'CheckpointLoaderSimple' },
  widgetName: 'ckpt_name',
});

afterEach(() => {
  cleanup();
  useModelFilesStore.of('').getState().clear();
  useSettingsStore.setState({ baseUrl: '' });
});

describe('一覧の取り直し', () => {
  it.each([
    ['失敗した', () => Promise.reject(new Error('x')), true],
    [
      '選択肢と食い違った',
      () => Promise.resolve(['a.safetensors', 'c.safetensors'].map((name) => modelFile(name))),
      false,
    ],
  ])('取り直しが%s でも画面は残り、失敗だけを知らせる', async (_, impl, failed) => {
    const port = comfyPort();
    const files = ['a.safetensors', 'b.safetensors'].map((name) => modelFile(name));
    const fetchFiles = vi.fn(impl);
    installComfyPort({ ...port, models: { ...port.models, fetchFiles } });
    useSettingsStore.setState({ baseUrl: 'http://127.0.0.1:8188' });
    useModelFilesStore
      .of('')
      .setState({ folders: new Map([[CHECKPOINT_FOLDER, modelFolder(files)]]) });
    render(<WidgetControl row={ROW} onCommit={vi.fn()} />);
    fireEvent.click(screen.getByLabelText(/^ckpt_name: /));
    const refresh = await screen.findByRole('button', { name: /一覧を再読み込み/ });
    await act(async () => {
      fireEvent.click(refresh);
      await Promise.resolve();
      await Promise.resolve();
    });
    installComfyPort(port);
    const [dialog] = screen.queryAllByRole('dialog');
    expect(dialog).toBeDefined();
    expect(dialog?.querySelector('.text-destructive') !== null).toBe(failed);
  });

  it('同じ一覧が返れば画面は残り、閉じた後も開ける', async () => {
    const port = comfyPort();
    const files = ['a.safetensors', 'b.safetensors'].map((name) => modelFile(name));
    const fetchFiles = vi.fn(() => Promise.resolve(files));
    installComfyPort({ ...port, models: { ...port.models, fetchFiles } });
    useSettingsStore.setState({ baseUrl: 'http://127.0.0.1:8188' });
    useModelFilesStore
      .of('')
      .setState({ folders: new Map([[CHECKPOINT_FOLDER, modelFolder(files)]]) });
    render(<WidgetControl row={ROW} onCommit={vi.fn()} />);
    const field = screen.getByLabelText(/^ckpt_name: /);
    fireEvent.click(field);
    const refresh = await screen.findByRole('button', { name: /一覧を再読み込み/ });
    await act(async () => {
      fireEvent.click(refresh);
      await Promise.resolve();
    });
    await waitFor(() => expect(fetchFiles).toHaveBeenCalled());
    expect(screen.queryAllByRole('dialog')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: /を閉じる$/ }));
    await waitFor(() => expect(screen.queryAllByRole('dialog')).toHaveLength(0));
    fireEvent.click(screen.getByLabelText(/^ckpt_name: /));
    expect(await screen.findAllByRole('dialog')).toHaveLength(1);
    installComfyPort(port);
  });
});
