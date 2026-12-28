// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { InsertBar } from '@/components/comfy/flow/InsertBar';
import { LORA_FOLDER } from '@/graph/model-files';
import { useConnectionStore } from '@/store/use-connection-store';
import { useDialogStore } from '@/store/use-dialog-store';
import { EMPTY_MODEL_FOLDER, useModelFilesStore } from '@/store/use-model-files-store';
import { useSettingsStore } from '@/store/use-settings-store';

import { stubMissingDom } from '../helpers/dom';
import { modelFile } from '../helpers/model-files';

const served = vi.hoisted(() => ({ files: [] as ReturnType<typeof modelFile>[] }));

vi.mock('@/comfy/models', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/comfy/models')>()),
  fetchModelFiles: () => Promise.resolve(served.files),
  fetchModelMetadata: () => new Promise(() => undefined),
}));
vi.mock('@/comfy/wildcards', () => ({ fetchWildcards: () => Promise.resolve(null) }));

const BASE = 'http://127.0.0.1:1';

beforeAll(stubMissingDom);

afterEach(() => {
  cleanup();
  useConnectionStore.of('').setState({ status: 'disconnected' });
  useModelFilesStore.of('').setState({ folders: new Map() });
});

describe('差し込みの Lora の取り直し', () => {
  it.each(['floating', 'embedded'] as const)(
    '%s で開いても、取り直すと増えたサブフォルダとファイルを出す',
    async (mode) => {
      useSettingsStore.setState({
        baseUrl: BASE,
        loraCopyFormat: '<lora:[name]:1>',
        dialogPanePins: { 'lora-insert:directory': true },
        dialogLayouts: { 'lora-insert': { mode } },
      });
      useConnectionStore.of('').setState({ status: 'connected' });
      served.files = [modelFile('a.safetensors')];
      useModelFilesStore.of('').setState({ folders: new Map([[LORA_FOLDER, EMPTY_MODEL_FOLDER]]) });
      const host = document.createElement('div');
      document.body.append(host);
      act(() => useDialogStore.getState().setEmbedHost(host));
      render(<InsertBar />);
      await waitFor(() =>
        expect(useModelFilesStore.of('').getState().folders.get(LORA_FOLDER)?.status).toBe('ready'),
      );

      fireEvent.click(screen.getByRole('button', { name: 'LoRA を差し込む' }));
      const dialog = await screen.findByRole('dialog');
      expect(within(dialog).queryByText('added')).toBeNull();
      expect(within(dialog).getByText('a')).toBeDefined();

      served.files = [modelFile('a.safetensors'), modelFile('added/b.safetensors')];
      fireEvent.click(within(dialog).getByRole('button', { name: /一覧を再読み込み/ }));
      await waitFor(() =>
        expect(useModelFilesStore.of('').getState().folders.get(LORA_FOLDER)?.files).toHaveLength(2),
      );
      expect(await within(dialog).findByText('b')).toBeDefined();
      expect(await within(dialog).findByText('added')).toBeDefined();
      useSettingsStore.setState({ dialogLayouts: {} });
      host.remove();
    },
  );
});
