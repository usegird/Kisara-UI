import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fetchModelNotes, hasModelNotesRoute } from '@/comfy/models';
import { fetchSavedNotes, listSavedNotes, saveNotes } from '@/comfy/notes';
import { useModelNotesStore } from '@/store/use-model-notes-store';

vi.mock('@/comfy/models', () => ({ hasModelNotesRoute: vi.fn(), fetchModelNotes: vi.fn() }));
vi.mock('@/comfy/notes', () => ({
  listSavedNotes: vi.fn(),
  fetchSavedNotes: vi.fn(),
  saveNotes: vi.fn(),
}));
const probe = vi.mocked(hasModelNotesRoute);
const pysssss = vi.mocked(fetchModelNotes);
const list = vi.mocked(listSavedNotes);
const saved = vi.mocked(fetchSavedNotes);
const save = vi.mocked(saveNotes);
const base = 'http://127.0.0.1:8188';

beforeEach(() => {
  vi.resetAllMocks();
  list.mockResolvedValue(new Set(['loras/a.safetensors.txt']));
  saved.mockResolvedValue('kisara');
  pysssss.mockResolvedValue('pysssss');
  useModelNotesStore.of('').setState({ status: 'idle', baseUrl: '', error: null });
});

describe('確かめる回数', () => {
  it('何度求められても、接続先ごとに 1 回だけ確かめる', async () => {
    probe.mockResolvedValue(false);
    const { ensure } = useModelNotesStore.of('').getState();

    await ensure(base);
    await ensure(base);

    expect(probe).toHaveBeenCalledTimes(1);
    expect(list).toHaveBeenCalledTimes(1);
    expect(useModelNotesStore.of('').getState().status).toBe('ready');
  });

  it('接続し直すと確かめ直す', async () => {
    probe.mockResolvedValue(true);
    await useModelNotesStore.of('').getState().ensure(base);

    useModelNotesStore.of('').getState().invalidate();
    await useModelNotesStore.of('').getState().ensure(base);

    expect(probe).toHaveBeenCalledTimes(2);
  });
});

describe('読み先', () => {
  it('kisara/ にあればそれを読み、pysssss の .txt は読まない', async () => {
    probe.mockResolvedValue(true);
    await useModelNotesStore.of('').getState().ensure(base);

    await expect(useModelNotesStore.of('').getState().read(base, 'loras', 'a.safetensors')).resolves.toBe(
      'kisara',
    );
    expect(pysssss).not.toHaveBeenCalled();
  });

  it('kisara/ のメモが空なら書いていないとみなし、pysssss の .txt を読む', async () => {
    probe.mockResolvedValue(true);
    saved.mockResolvedValue('  \n');
    await useModelNotesStore.of('').getState().ensure(base);
    await expect(useModelNotesStore.of('').getState().read(base, 'loras', 'a.safetensors')).resolves.toBe(
      'pysssss',
    );
  });

  it('kisara/ に無ければ pysssss の .txt を読み、拡張も無ければどちらも読まない', async () => {
    probe.mockResolvedValue(true);
    await useModelNotesStore.of('').getState().ensure(base);
    await expect(useModelNotesStore.of('').getState().read(base, 'loras', 'b.safetensors')).resolves.toBe(
      'pysssss',
    );

    useModelNotesStore.of('').setState({ pysssss: false });
    await expect(
      useModelNotesStore.of('').getState().read(base, 'loras', 'b.safetensors'),
    ).resolves.toBeNull();
    expect(saved).not.toHaveBeenCalled();
  });

  it('拡張が無くても書け、書いた後は kisara/ を読む', async () => {
    probe.mockResolvedValue(false);
    await useModelNotesStore.of('').getState().ensure(base);

    saved.mockResolvedValueOnce(null);
    await useModelNotesStore
      .of('').getState()
      .save(base, 'loras', 'b.safetensors', { text: 'memo', shown: null });
    await useModelNotesStore.of('').getState().read(base, 'loras', 'b.safetensors');

    expect(save).toHaveBeenCalledWith(
      base,
      { folder: 'loras', filename: 'b.safetensors', text: 'memo' },
      undefined,
    );
    expect(saved).toHaveBeenCalledWith(base, 'loras', 'b.safetensors', undefined);
  });
});

describe('書く直前の読み直し', () => {
  it('一覧に無くても kisara/ に別の中身があれば書かずに断り、出していた中身と同じなら書く', async () => {
    probe.mockResolvedValue(true);
    list.mockResolvedValue(new Set());
    await useModelNotesStore.of('').getState().ensure(base);
    saved.mockResolvedValueOnce('他の画面のメモ');

    await expect(
      useModelNotesStore
        .of('').getState()
        .save(base, 'loras', 'b.safetensors', { text: 'new', shown: 'pysssss' }),
    ).rejects.toThrow();
    expect(save).not.toHaveBeenCalled();

    saved.mockResolvedValueOnce('他の画面のメモ');
    await useModelNotesStore
      .of('').getState()
      .save(base, 'loras', 'b.safetensors', { text: 'new', shown: '他の画面のメモ' });
    expect(save).toHaveBeenCalledOnce();
  });
});

describe('片方だけの失敗', () => {
  it('一覧だけ読めなければ有無が分からないとして直接読み、拡張は使える', async () => {
    probe.mockResolvedValue(true);
    list.mockRejectedValue(new Error('offline'));
    await useModelNotesStore.of('').getState().ensure(base);

    expect([useModelNotesStore.of('').getState().status, useModelNotesStore.of('').getState().saved]).toEqual([
      'ready',
      null,
    ]);
    await expect(useModelNotesStore.of('').getState().read(base, 'loras', 'z.safetensors')).resolves.toBe(
      'kisara',
    );
    expect(saved).toHaveBeenCalled();
  });

  it('両方とも失敗したら置き場を失敗にする', async () => {
    probe.mockRejectedValue(new Error('offline'));
    list.mockRejectedValue(new Error('offline'));
    await useModelNotesStore.of('').getState().ensure(base);
    expect(useModelNotesStore.of('').getState().status).toBe('error');
  });
});
