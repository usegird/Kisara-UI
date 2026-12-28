// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { LORA_FOLDER } from '@/graph/model-files';
import { useModelPickerRefresh } from '@/hooks/flow/use-model-picker-refresh';
import { comfyPort, installComfyPort } from '@/store/ports/comfy-port';
import { useDefinitionsStore } from '@/store/use-definitions-store';
import { useModelFilesStore } from '@/store/use-model-files-store';
import { useSettingsStore } from '@/store/use-settings-store';

import { rejectWith } from '../helpers/comfy-failure';
import { modelFile } from '../helpers/model-files';

const BASE = 'http://127.0.0.1:8188';
const original = useDefinitionsStore.of('').getState().reloadOptions;

let port: ReturnType<typeof comfyPort>;
let order: string[];
let reloadOptions: ReturnType<typeof vi.fn<(baseUrl: string, className: string) => Promise<void>>>;

beforeEach(() => {
  port = comfyPort();
  order = [];
  reloadOptions = vi.fn((_baseUrl: string, className: string) => {
    order.push(`options:${className}`);
    return Promise.resolve();
  });
  useDefinitionsStore.of('').setState({ reloadOptions });
  useSettingsStore.setState({ baseUrl: BASE });
});

afterEach(() => {
  cleanup();
  installComfyPort(port);
  useDefinitionsStore.of('').setState({ reloadOptions: original });
  useModelFilesStore.of('').getState().clear();
  useSettingsStore.setState({ baseUrl: '' });
});

function installFiles(fetchFiles: () => Promise<ReturnType<typeof modelFile>[]>): void {
  installComfyPort({
    ...port,
    models: {
      ...port.models,
      fetchFiles: () => {
        order.push('list');
        return fetchFiles();
      },
    },
  });
}

describe('モデルの選択の取り直し', () => {
  it('一覧を取ってから、その行のクラスの選択肢を取り直す', async () => {
    installFiles(() => Promise.resolve([modelFile('added/b.safetensors')]));
    const { result } = renderHook(() => useModelPickerRefresh(LORA_FOLDER, 'LoraLoader'));
    await act(async () => {
      result.current.refresh();
      await vi.waitFor(() => expect(reloadOptions).toHaveBeenCalled());
    });
    expect(order).toEqual(['list', 'options:LoraLoader']);
    expect(reloadOptions).toHaveBeenCalledWith(BASE, 'LoraLoader');
  });

  it('一覧が取れなければ、選択肢は取り直さない', async () => {
    installFiles(() => rejectWith('timeout'));
    const { result } = renderHook(() => useModelPickerRefresh(LORA_FOLDER, 'LoraLoader'));
    await act(async () => {
      result.current.refresh();
      await vi.waitFor(() =>
        expect(useModelFilesStore.of('').getState().folders.get(LORA_FOLDER)?.status).toBe('error'),
      );
    });
    expect(reloadOptions).not.toHaveBeenCalled();
  });
});
