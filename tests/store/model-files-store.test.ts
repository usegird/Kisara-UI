import { describe, expect, it, vi } from 'vitest';

import { ComfyRequestError } from '@/comfy/request-error';
import type { ModelFile } from '@/graph/model-files';
import { createModelFilesStore } from '@/store/use-model-files-store';

import { modelFile } from '../helpers/model-files';

const BASE = 'http://127.0.0.1:8188';

describe('つながり直したときの取り直し', () => {
  it('失敗した種別だけ取り直し、取れた種別には触らない', async () => {
    let down = true;
    const fetchFiles = vi.fn((_: string, folder: string): Promise<ModelFile[]> =>
      down && folder === 'loras'
        ? Promise.reject(new Error('down'))
        : Promise.resolve([modelFile(`${folder}.safetensors`)]),
    );
    const store = createModelFilesStore({ fetchFiles });

    await store.getState().ensure(BASE, 'loras');
    await store.getState().ensure(BASE, 'checkpoints');
    expect(store.getState().folders.get('loras')?.status).toBe('error');

    down = false;
    await store.getState().ensure(BASE, 'loras');
    expect(store.getState().folders.get('loras')?.status).toBe('error');

    fetchFiles.mockClear();
    await store.getState().retryFailed(BASE);

    expect(fetchFiles.mock.calls.map((call) => call[1])).toEqual(['loras']);
    expect(store.getState().folders.get('loras')?.status).toBe('ready');
  });
});

describe('手での取り直し', () => {
  it('一覧は新しいものに入れ替え、見た名前は残し、失敗したら前の一覧のまま理由を持つ', async () => {
    const fetchFiles = vi.fn((): Promise<ModelFile[]> =>
      Promise.resolve([modelFile('a.safetensors')]),
    );
    const store = createModelFilesStore({ fetchFiles });
    await store.getState().ensure(BASE, 'checkpoints');

    fetchFiles.mockResolvedValueOnce([modelFile('b.safetensors')]);
    await store.getState().refresh(BASE, 'checkpoints');
    const refreshed = store.getState().folders.get('checkpoints');
    expect([...(refreshed?.index.keys() ?? [])]).toEqual(['b.safetensors']);
    expect([...(refreshed?.seen ?? [])]).toEqual(['a.safetensors', 'b.safetensors']);

    fetchFiles.mockRejectedValueOnce(new Error('down'));
    await store.getState().refresh(BASE, 'checkpoints');
    const failed = store.getState().folders.get('checkpoints');
    expect([failed?.status, failed?.error !== null, [...(failed?.index.keys() ?? [])]]).toEqual([
      'error',
      true,
      ['b.safetensors'],
    ]);
  });
});

describe('接続先と経路', () => {
  it('別の接続先を取り始めたら前の一覧を捨て、取っている間に替わったら古い結果を入れない', async () => {
    let finishA: (files: ModelFile[]) => void = () => undefined;
    const fetchFiles = vi.fn((baseUrl: string): Promise<ModelFile[]> =>
      baseUrl === 'http://a:1'
        ? new Promise((resolve) => (finishA = resolve))
        : Promise.reject(new Error('offline')),
    );
    const store = createModelFilesStore({ fetchFiles });

    const first = store.getState().refresh('http://a:1', 'loras');
    await store.getState().refresh('http://b:1', 'loras');
    finishA([modelFile('a.safetensors')]);
    await first;

    expect(store.getState().host).toBe('b:1');
    expect(store.getState().folders.get('loras')?.files).toEqual([]);
  });

  it('404 は経路が無いとし、通知の口が開いたときに確かめ直す', async () => {
    const fetchFiles = vi.fn((): Promise<ModelFile[]> =>
      Promise.reject(new ComfyRequestError('http', BASE, { status: 404 })),
    );
    const store = createModelFilesStore({ fetchFiles });
    await store.getState().ensure(BASE, 'loras');
    expect(store.getState().folders.get('loras')?.status).toBe('unavailable');

    fetchFiles.mockResolvedValueOnce([modelFile('a.safetensors')]);
    await store.getState().retryFailed(BASE);
    expect(store.getState().folders.get('loras')?.status).toBe('ready');
  });
});
