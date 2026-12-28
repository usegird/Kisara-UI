import { describe, expect, it, vi } from 'vitest';

import { ComfyRequestError } from '@/comfy/client';
import {
  DELETED_KIND,
  dictionaryKey,
  tagSourceKey,
  type TagDictionary,
} from '@/graph/tag-dictionary';
import type { TagsPort } from '@/port/tags';
import { useSettingsStore } from '@/store/use-settings-store';
import { createTagsStore, useTagsStore, type TagChanges } from '@/store/use-tags-store';

import { tagEntry } from '../helpers/tags';

const base = 'http://127.0.0.1:8188';

function setup(dictionaries: TagDictionary[] = [], deleted: string[] = []) {
  const files = new Map(dictionaries.map((item) => [dictionaryKey(item.name), item]));
  const server = { overrides: deleted.map((tag) => ({ ...tagEntry(tag), kind: DELETED_KIND })) };
  const deps = {
    fetchPysssss: vi.fn<TagsPort['fetchPysssss']>(() =>
      Promise.resolve([tagEntry('smile', 5), tagEntry('cat', 1)]),
    ),
    fetchDictionaries: vi.fn<TagsPort['fetchDictionaries']>(() =>
      Promise.resolve([...files.values()]),
    ),
    fetchDictionary: vi.fn<TagsPort['fetchDictionary']>((_baseUrl, name) =>
      Promise.resolve(files.get(dictionaryKey(name))?.entries.slice() ?? null),
    ),
    fetchOverrides: vi.fn<TagsPort['fetchOverrides']>(() => Promise.resolve(server.overrides)),
    saveDictionary: vi.fn<TagsPort['saveDictionary']>((_baseUrl, dictionary) => {
      files.set(dictionaryKey(dictionary.name), dictionary);
      return Promise.resolve();
    }),
    saveOverrides: vi.fn<TagsPort['saveOverrides']>((_baseUrl, overrides) => {
      server.overrides = [...overrides];
      return Promise.resolve();
    }),
  };
  return { deps, files, server, store: createTagsStore(deps) };
}

function keys(store: ReturnType<typeof setup>['store']): string[] {
  return store
    .getState()
    .merged.map((tag) => tag.key)
    .sort();
}

function names(store: ReturnType<typeof setup>['store']): string[] {
  return store.getState().dictionaries.map((dictionary) => dictionary.name);
}

describe('useTagsStore', () => {
  it('読むと既定の辞書を先に、ほかを名前の順に並べ、消したタグを除いて合わせる', async () => {
    const { store } = setup(
      [
        { name: 'b', entries: [] },
        { name: 'KisaraUI', entries: [tagEntry('dog')] },
      ],
      ['cat'],
    );
    await store.getState().load(base);

    expect(names(store)).toEqual(['KisaraUI', 'b']);
    expect(keys(store)).toEqual(['dog', 'smile']);
  });

  it('pysssss で消したタグは pysssss の行にだけ効き、辞書の同じタグは残す', async () => {
    const { store } = setup([{ name: 'mine', entries: [tagEntry('smile')] }], ['smile', 'cat']);
    await store.getState().load(base);

    expect(keys(store)).toEqual(['smile']);
    expect(store.getState().merged[0]?.source).toBe('mine');
  });

  it('無効にした辞書は合わせず、設定を戻すと合わせた一覧を作り直す', async () => {
    useSettingsStore.setState({ tagSourcesOff: [tagSourceKey('mine')] });
    const { store } = setup([{ name: 'mine', entries: [tagEntry('dog')] }]);
    await store.getState().load(base);
    expect(keys(store)).toEqual(['cat', 'smile']);

    const { pysssss, dictionaries, overrides } = store.getState();
    useTagsStore.of('').setState({ pysssss, dictionaries, overrides });
    useSettingsStore.getState().setTagSourceOn(tagSourceKey('mine'), true);
    expect(useTagsStore.of('').getState().merged.map((tag) => tag.key)).toContain('dog');
  });

  it('同じ接続先の読み直しが失敗しても補完の材料は残して書けなくし、別の接続先を読み始めたら捨てる', async () => {
    const { deps, store } = setup();
    await store.getState().load(base);
    deps.fetchPysssss.mockRejectedValueOnce(new Error('HTTP 500'));

    await store.getState().refresh(base);
    expect([store.getState().status, keys(store).length]).toEqual(['error', 2]);
    await expect(store.getState().commit(base, changes({}))).resolves.toBe('not-loaded');

    deps.fetchPysssss.mockRejectedValueOnce(new Error('offline'));
    await store.getState().refresh('http://other:8188');
    expect(keys(store)).toEqual([]);
  });

  it('読み終える前は書かない', async () => {
    const { store, deps } = setup();

    await expect(store.getState().commit(base, changes({}))).resolves.toBe('not-loaded');
    expect(deps.saveOverrides).not.toHaveBeenCalled();
  });

  it('確定で上書き・新しい辞書・pysssss の上書きをまとめて書き、手元にも入れる', async () => {
    const { store, deps } = setup([{ name: 'kept', entries: [] }]);
    await store.getState().load(base);

    const result = store.getState().commit(
      base,
      changes({
        dictionaries: [
          { name: 'KisaraUI', entries: [tagEntry('Cat', 9)] },
          { name: 'kept', entries: [tagEntry('dog')] },
          { name: 'new', entries: [] },
        ],
        overrides: [{ ...tagEntry('smile'), kind: DELETED_KIND }],
      }),
    );
    await expect(result).resolves.toBeNull();
    expect(deps.saveOverrides).toHaveBeenCalledTimes(1);

    const overwrite = deps.saveDictionary.mock.calls.map((call) => [call[1].name, call[2]]);
    expect(overwrite).toEqual([
      ['KisaraUI', true],
      ['kept', true],
      ['new', false],
    ]);
    expect(names(store)).toEqual(['KisaraUI', 'kept', 'new']);
    expect(keys(store)).toEqual(['cat', 'dog']);
  });

  it('名前の空の新しい辞書があれば何も書かない', async () => {
    const { store, deps } = setup([{ name: 'a', entries: [] }]);
    await store.getState().load(base);

    const result = store.getState().commit(
      base,
      changes({
        dictionaries: [
          { name: 'a', entries: [tagEntry('x')] },
          { name: ' ', entries: [] },
        ],
      }),
    );
    await expect(result).resolves.toBe('empty-name');
    expect(deps.saveDictionary).not.toHaveBeenCalled();
  });

  it('途中で断られたら、書けた分だけを手元に入れて理由を持つ', async () => {
    const { store, deps } = setup([{ name: 'a', entries: [] }]);
    await store.getState().load(base);
    deps.saveDictionary.mockResolvedValueOnce().mockRejectedValueOnce(new Error('boom'));

    const result = store.getState().commit(
      base,
      changes({
        dictionaries: [
          { name: 'a', entries: [tagEntry('x')] },
          { name: 'b', entries: [tagEntry('y')] },
        ],
      }),
    );
    await expect(result).resolves.toBe('failed');

    expect(names(store)).toEqual(['a']);
    expect(keys(store)).toContain('x');
    expect(store.getState().error).not.toBeNull();
  });

  it('上書きする辞書・pysssss の上書きをほかの画面が書き換えていたら、何も書かずに理由を持つ', async () => {
    const { store, deps, files, server } = setup([{ name: 'a', entries: [] }]);
    await store.getState().load(base);
    files.set(dictionaryKey('a'), { name: 'a', entries: [tagEntry('other')] });

    const edit = changes({ dictionaries: [{ name: 'a', entries: [tagEntry('x')] }] });
    await expect(store.getState().commit(base, edit)).resolves.toBe('failed');
    expect(deps.saveDictionary).not.toHaveBeenCalled();
    expect(store.getState().error).toContain('ほかの画面');

    await store.getState().refresh(base);
    server.overrides = [tagEntry('late')];
    const both = changes({ ...edit, overrides: [tagEntry('cat')] });
    await expect(store.getState().commit(base, both)).resolves.toBe('failed');
    expect(deps.saveDictionary).not.toHaveBeenCalled();
    await store.getState().refresh(base);
    const done = await store.getState().commit(base, both);
    expect(store.getState().error).toBeNull();
    expect(done).toBeNull();
    expect(deps.saveOverrides).toHaveBeenCalledTimes(1);
  });

  it('新しい辞書の名前が接続先で重なった（409）ら、その旨を理由にする', async () => {
    const { store, deps } = setup();
    await store.getState().load(base);
    deps.saveDictionary.mockRejectedValueOnce(new ComfyRequestError('http', base, { status: 409 }));

    const edit = changes({ dictionaries: [{ name: 'new', entries: [tagEntry('x')] }] });
    await expect(store.getState().commit(base, edit)).resolves.toBe('failed');
    expect(store.getState().error).toContain('同じ名前の辞書のファイル');
  });
});

function changes(part: Partial<TagChanges>): TagChanges {
  return { dictionaries: [], overrides: null, ...part };
}
