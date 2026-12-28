import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ComfyRequestError } from '@/comfy/request-error';
import type { ManagerModel } from '@/graph/manager-models';
import { comfyPort, installComfyPort } from '@/store/ports/comfy-port';
import {
  forgetModelSources,
  selectManagerModels,
  useModelSourcesStore,
} from '@/store/use-model-sources-store';

const BASE = 'http://127.0.0.1:8188';
const MODEL: ManagerModel = { filename: 'a', url: 'https://x/a', savePath: 'vae', type: 'vae' };

let port: ReturnType<typeof comfyPort>;
let fetchModels: ReturnType<typeof vi.fn<() => Promise<ManagerModel[] | null>>>;

beforeEach(() => {
  port = comfyPort();
  fetchModels = vi.fn(() => Promise.resolve<ManagerModel[] | null>([MODEL]));
  installComfyPort({ ...port, manager: { ...port.manager, fetchModels } });
  forgetModelSources();
});

afterEach(() => {
  installComfyPort(port);
  forgetModelSources();
});

describe('Manager のモデルの一覧', () => {
  it('接続先ごとに 1 回だけ取り、ほかの接続先の一覧は返さない', async () => {
    const { ensure } = useModelSourcesStore.of('').getState();
    ensure(BASE);
    expect(selectManagerModels(useModelSourcesStore.of('').getState(), BASE).loading).toBe(true);
    ensure(BASE);
    await vi.waitFor(() =>
      expect(selectManagerModels(useModelSourcesStore.of('').getState(), BASE)).toEqual({
        models: [MODEL],
        loading: false,
        error: null,
      }),
    );
    expect(fetchModels).toHaveBeenCalledOnce();
    expect(
      selectManagerModels(useModelSourcesStore.of('').getState(), 'http://other:8188').models,
    ).toEqual([]);
  });

  it('Manager が無い（404）なら理由を持たず、接続し直すまで取り直さない', async () => {
    fetchModels.mockResolvedValueOnce(null);
    useModelSourcesStore.of('').getState().ensure(BASE);
    await vi.waitFor(() => expect(fetchModels).toHaveBeenCalledOnce());
    await vi.waitFor(() =>
      expect(selectManagerModels(useModelSourcesStore.of('').getState(), BASE).loading).toBe(false),
    );
    expect(selectManagerModels(useModelSourcesStore.of('').getState(), BASE).error).toBeNull();
    useModelSourcesStore.of('').getState().ensure(BASE);
    expect(fetchModels).toHaveBeenCalledOnce();

    useModelSourcesStore.of('').getState().invalidate();
    useModelSourcesStore.of('').getState().ensure(BASE);
    expect(fetchModels).toHaveBeenCalledTimes(2);
  });

  it('取れなかったら理由を持ち、時間をおけば直りうる失敗だけ次に要るときに取り直す', async () => {
    fetchModels.mockRejectedValueOnce(new ComfyRequestError('unreachable', BASE));
    useModelSourcesStore.of('').getState().ensure(BASE);
    await vi.waitFor(() =>
      expect(selectManagerModels(useModelSourcesStore.of('').getState(), BASE).error).not.toBeNull(),
    );
    fetchModels.mockRejectedValueOnce(new ComfyRequestError('parse', BASE));
    useModelSourcesStore.of('').getState().ensure(BASE);
    await vi.waitFor(() => expect(fetchModels).toHaveBeenCalledTimes(2));
    await vi.waitFor(() =>
      expect(selectManagerModels(useModelSourcesStore.of('').getState(), BASE).loading).toBe(false),
    );
    useModelSourcesStore.of('').getState().ensure(BASE);
    expect(fetchModels).toHaveBeenCalledTimes(2);
  });
});
