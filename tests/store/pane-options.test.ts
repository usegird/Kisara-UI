import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ensureClassOptions } from '@/store/chat/pane-options';
import { useDefinitionsStore } from '@/store/use-definitions-store';

import { definition, definitionMap, widget } from '../helpers/definitions';

const URL = 'http://comfy.test';
const store = useDefinitionsStore.of(URL);
const original = store.getState().ensureOptions;
const failure = {
  kind: 'unreachable',
  url: URL,
  message: '',
  reasonCode: 'unreachable',
  params: {},
} as const;
const withOptions = (options: string[] | null): ReturnType<typeof definitionMap> =>
  definitionMap(definition('Scale', [{ ...widget('method', 'COMBO'), options }]));

beforeEach(() => {
  store.setState({
    definitions: withOptions(null),
    optionsErrors: new Map([['Scale', failure]]),
  });
});

afterEach(() => {
  store.setState({ definitions: new Map(), optionsErrors: new Map(), ensureOptions: original });
});

describe('値を確かめる前の選択肢の取得', () => {
  it('前に取れなかったクラスも取り直し、終わるまで待つ', async () => {
    const ensureOptions = vi.fn(async () => {
      await Promise.resolve();
      store.setState({ definitions: withOptions(['lanczos']), optionsErrors: new Map() });
    });
    store.setState({ ensureOptions });
    await ensureClassOptions(URL, ['Scale'], new AbortController().signal);
    expect(store.getState().definitions.get('Scale')?.inputs[0]?.options).toEqual(['lanczos']);
    await ensureClassOptions(URL, ['Scale'], new AbortController().signal);
    expect(ensureOptions).toHaveBeenCalledTimes(1);
  });

  it('また取れなければ、1 度だけ試して戻る', async () => {
    const ensureOptions = vi.fn(() => Promise.resolve());
    store.setState({ ensureOptions });
    await ensureClassOptions(URL, ['Scale'], new AbortController().signal);
    expect(ensureOptions).toHaveBeenCalledTimes(1);
  });
});
