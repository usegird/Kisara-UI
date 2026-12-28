import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { catalogItems, catalogKeyOf } from '@/graph/image-catalog';
import type { ImageProbe } from '@/port/files';
import { forgetGoneTemps } from '@/store/kit/gone-temps';
import {
  confirmOnServer,
  forgetImageProbes,
  probeInputDates,
  verifyImage,
} from '@/store/kit/image-files-probe';
import { comfyPort, installComfyPort } from '@/store/ports/comfy-port';
import { forgetImageFiles, selectCatalog, useImageFilesStore } from '@/store/use-image-files-store';

import { outputFile } from '../helpers/queue';

const BASE = 'http://comfy:8188';

let probe: ReturnType<typeof vi.fn<(value: string) => Promise<ImageProbe>>>;

function catalog(): ReturnType<typeof selectCatalog> {
  return selectCatalog(useImageFilesStore.of('').getState(), BASE);
}

beforeEach(() => {
  forgetImageFiles();
  forgetImageProbes();
  forgetGoneTemps();
  probe = vi.fn((_value: string) =>
    Promise.resolve<ImageProbe>({ kind: 'present', modifiedAt: 50 }),
  );
  const port = comfyPort();
  installComfyPort({
    ...port,
    inputImages: { ...port.inputImages, probe: (_baseUrl, value) => probe(value) },
  });
});

afterEach(() => {
  forgetImageFiles();
});

describe('input の日時', () => {
  it('日時の分からない input の日時を取り、無いと答えたものは外し、2 回目は取らない', async () => {
    useImageFilesStore.of('').getState().noteInputs(BASE, ['a.png', 'b.png']);
    probe.mockImplementation((value) =>
      Promise.resolve(value === 'b.png' ? { kind: 'gone' } : { kind: 'present', modifiedAt: 42 }),
    );
    await probeInputDates(BASE, catalog());
    expect(catalogItems(catalog()).map((item) => [item.value, item.modifiedAt])).toEqual([
      ['a.png', 42],
    ]);
    await probeInputDates(BASE, catalog());
    expect(probe).toHaveBeenCalledTimes(2);
  });
});

describe('読めなかったカード', () => {
  it('無いと答えたら外し、応答が無いだけなら残す', async () => {
    useImageFilesStore
      .of('').getState()
      .noteRuns(BASE, [{ outputs: [outputFile('a.png', 'output')], finishedAt: 1 }]);
    const record = catalog().get(catalogKeyOf(outputFile('a.png', 'output')));
    if (record === undefined) throw new Error('no record');

    probe.mockResolvedValueOnce({ kind: 'unknown' });
    await verifyImage(BASE, record);
    expect(catalogItems(catalog())).toHaveLength(1);

    probe.mockResolvedValueOnce({ kind: 'gone' });
    await verifyImage(BASE, record);
    expect(catalogItems(catalog())).toEqual([]);
  });
});

describe('送る前の確認', () => {
  it('ブラウザのキャッシュで見えていても、無いと答えたら送れないとして消えた印を付け、次は確かめずに断る', async () => {
    const file = outputFile('cached.png', 'temp');
    useImageFilesStore.of('').getState().noteRuns(BASE, [{ outputs: [file], finishedAt: 1 }]);
    probe.mockResolvedValueOnce({ kind: 'unknown' });
    expect(await confirmOnServer(BASE, file)).toBe(true);

    probe.mockResolvedValueOnce({ kind: 'gone' });
    expect(await confirmOnServer(BASE, file)).toBe(false);
    expect(catalogItems(catalog())).toEqual([]);

    expect(await confirmOnServer(BASE, file)).toBe(false);
    expect(probe).toHaveBeenCalledTimes(2);
  });
});
