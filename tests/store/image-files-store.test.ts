import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { catalogItems } from '@/graph/image-catalog';
import { parseImageCatalog, serializeImageCatalog } from '@/graph/image-catalog-file';
import { forgetListRetries, retryFailedLists } from '@/store/kit/list-retry';
import { comfyPort, installComfyPort } from '@/store/ports/comfy-port';
import {
  flushImageFiles,
  forgetImageFiles,
  isGoneInList,
  selectCatalog,
  useImageFilesStore,
} from '@/store/use-image-files-store';
import { useSettingsStore } from '@/store/use-settings-store';

import { rejectWith } from '../helpers/comfy-failure';
import { outputFile } from '../helpers/queue';

const BASE = 'http://comfy:8188';
const LIST_RETRY_GAP = 60_000;

let stored: Record<string, unknown>;
let saved: string[];
let fetchFails: boolean;
let saveFails: boolean;

beforeEach(() => {
  forgetImageFiles();
  stored = {};
  saved = [];
  fetchFails = false;
  saveFails = false;
  forgetListRetries();
  const port = comfyPort();
  installComfyPort({
    ...port,
    runHistory: {
      ...port.runHistory,
      fetchImageFiles: (_baseUrl, type) =>
        fetchFails ? Promise.reject(new Error('offline')) : Promise.resolve(stored[type] ?? null),
      saveImageFiles: (_baseUrl, type, body) => {
        if (saveFails) return rejectWith('unreachable');
        saved.push(type);
        stored[type] = JSON.parse(body);
        return Promise.resolve();
      },
    },
  });
});

afterEach(() => {
  forgetImageFiles();
  useSettingsStore.setState({ recordRunHistory: false });
});

describe('リストのファイル', () => {
  it('書いて読み戻すと同じ中身になり、版の違うファイルは空として読む', () => {
    useImageFilesStore
      .of('').getState()
      .noteRuns(BASE, [{ outputs: [outputFile('a.png', 'temp')], finishedAt: 5, session: 's1' }]);
    const catalog = selectCatalog(useImageFilesStore.of('').getState(), BASE);
    expect(parseImageCatalog(JSON.parse(serializeImageCatalog(catalog)))).toEqual(catalog);
    expect(parseImageCatalog({ version: 99, files: [] }).size).toBe(0);
  });

  it('記録を残す設定が切なら書かない', async () => {
    useImageFilesStore.of('').getState().noteUpload(BASE, 'kisara/u.png [temp]', 1);
    await flushImageFiles();
    expect(saved).toEqual([]);
  });

  it('変わった置き場のファイルだけを、読み直してほかの画面の書いた分を残して書く。読めなければ書かない', async () => {
    useSettingsStore.setState({ recordRunHistory: true });
    stored.temp = JSON.parse(
      serializeImageCatalog(
        new Map([
          [
            'temp||other.png',
            { type: 'temp', subfolder: '', filename: 'other.png', modifiedAt: 3, source: 'run' },
          ],
        ]),
      ),
    );
    useImageFilesStore.of('').getState().noteUpload(BASE, 'kisara/u.png [temp]', 1);
    await flushImageFiles();
    expect(saved).toEqual(['temp']);
    expect(
      catalogItems(parseImageCatalog(stored.temp))
        .map((item) => item.label)
        .sort(),
    ).toEqual(['other.png', 'u.png']);

    fetchFails = true;
    useImageFilesStore.of('').getState().noteUpload(BASE, 'kisara/v.png [temp]', 2);
    await flushImageFiles();
    expect(saved).toHaveLength(1);
  });

  it('読み終える前に足した分が接続先のリストと同じなら書かない', async () => {
    useSettingsStore.setState({ recordRunHistory: true });
    const run = { outputs: [outputFile('a.png', 'output')], finishedAt: 5, session: 's1' };
    const store = useImageFilesStore.of('').getState();
    store.noteRuns(BASE, [run]);
    await flushImageFiles();
    expect(saved).toEqual(['output']);

    forgetImageFiles();
    stored.input = JSON.parse(
      serializeImageCatalog(
        new Map([
          [
            'input||i.png',
            { type: 'input', subfolder: '', filename: 'i.png', modifiedAt: 7, source: 'option' },
          ],
        ]),
      ),
    );
    store.noteInputs(BASE, ['i.png']);
    store.noteRuns(BASE, [run]);
    await flushImageFiles();
    expect(saved).toEqual(['output']);
  });

  it('形の違うファイルは上書きせず、版だけが違うファイルは上書きする', async () => {
    useSettingsStore.setState({ recordRunHistory: true });
    stored.temp = { something: 'else' };
    useImageFilesStore.of('').getState().noteUpload(BASE, 'kisara/u.png [temp]', 1);
    await flushImageFiles();
    expect(saved).toEqual([]);

    stored.temp = { version: 0, files: [] };
    useImageFilesStore.of('').getState().noteUpload(BASE, 'kisara/v.png [temp]', 2);
    await flushImageFiles();
    expect(saved).toEqual(['temp']);
  });

  it('書けなかった・読み直せなかった置き場は捨てず、通知の口が開いたときに書き直す', async () => {
    useSettingsStore.setState({ recordRunHistory: true });
    saveFails = true;
    useImageFilesStore.of('').getState().noteUpload(BASE, 'kisara/u.png [temp]', 1);
    await flushImageFiles();
    expect(saved).toEqual([]);

    saveFails = false;
    fetchFails = true;
    retryFailedLists(BASE, 0);
    await settle();
    expect(saved).toEqual([]);

    fetchFails = false;
    retryFailedLists(BASE, LIST_RETRY_GAP);
    await settle();
    expect(saved).toEqual(['temp']);
  });

  it('読むときは置き場ごとのファイルを合わせ、消えた印はその実行より前の結果だけに効く', async () => {
    stored.output = JSON.parse(
      serializeImageCatalog(
        new Map([
          [
            'output||o.png',
            { type: 'output', subfolder: '', filename: 'o.png', modifiedAt: 1, source: 'run' },
          ],
        ]),
      ),
    );
    stored.temp = JSON.parse(
      serializeImageCatalog(
        new Map([
          [
            'temp||a.png',
            {
              type: 'temp',
              subfolder: '',
              filename: 'a.png',
              modifiedAt: 5,
              source: 'run',
              goneAt: 5,
            },
          ],
        ]),
      ),
    );
    await useImageFilesStore.of('').getState().load(BASE);
    expect(selectCatalog(useImageFilesStore.of('').getState(), BASE).size).toBe(2);
    const file = outputFile('a.png', 'temp');
    expect(isGoneInList(BASE, file, 5)).toBe(true);
    expect(isGoneInList(BASE, file, 9)).toBe(false);
  });
});

describe('記録の削除', () => {
  it('消したセッションの実行の結果をリストから外す', () => {
    const store = useImageFilesStore.of('').getState();
    store.noteRuns(BASE, [
      { outputs: [outputFile('a.png', 'output')], finishedAt: 1, session: 's1' },
      { outputs: [outputFile('b.png', 'output')], finishedAt: 2, session: 's2' },
    ]);
    store.forgetSession(BASE, 's1');
    expect(
      catalogItems(selectCatalog(useImageFilesStore.of('').getState(), BASE)).map((i) => i.label),
    ).toEqual(['b.png']);
  });
});

function settle(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}
