// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useInsertSources } from '@/hooks/flow/use-insert-sources';
import { useConnectionStore } from '@/store/use-connection-store';
import { useModelFilesStore } from '@/store/use-model-files-store';
import { useSettingsStore } from '@/store/use-settings-store';
import { useStylesStore } from '@/store/use-styles-store';
import { useTagsStore } from '@/store/use-tags-store';
import { useWildcardsStore } from '@/store/use-wildcards-store';

const BASE = 'http://127.0.0.1:1';

const initialStyles = useStylesStore.of('').getState();
const initialTags = useTagsStore.of('').getState();
const initialWildcards = useWildcardsStore.of('').getState();
const initialModels = useModelFilesStore.of('').getState();

function stubLoads(): { styles: ReturnType<typeof vi.fn>; tags: ReturnType<typeof vi.fn> } {
  const styles = vi.fn(() => {
    useStylesStore.of('').setState({ status: 'loading' });
    return Promise.resolve();
  });
  const tags = vi.fn(() => {
    useTagsStore.of('').setState({ status: 'loading' });
    return Promise.resolve();
  });
  useStylesStore.of('').setState({ status: 'idle', load: styles });
  useTagsStore.of('').setState({ status: 'idle', load: tags });
  useWildcardsStore.of('').setState({ ensure: () => Promise.resolve() });
  useModelFilesStore.of('').setState({ ensure: () => Promise.resolve() });
  return { styles, tags };
}

function useForgetOnConnect(): void {
  const connected = useConnectionStore((state) => state.status === 'connected');
  useEffect(() => {
    if (!connected) return;
    useStylesStore.of('').getState().invalidate();
    useTagsStore.of('').getState().invalidate();
  }, [connected]);
}

beforeEach(() => {
  useSettingsStore.setState({ baseUrl: BASE });
  useConnectionStore.of('').setState({ status: 'disconnected' });
});

afterEach(() => {
  cleanup();
  useStylesStore.of('').setState(initialStyles, true);
  useTagsStore.of('').setState(initialTags, true);
  useWildcardsStore.of('').setState(initialWildcards, true);
  useModelFilesStore.of('').setState(initialModels, true);
  useConnectionStore.of('').setState({ status: 'disconnected' });
});

describe('差し込みのアイコンの一覧の取り直し', () => {
  it('取り始めたのと同じ描画の間に控えを捨てられても、取り直して読み込みで止まらない', () => {
    const loads = stubLoads();
    const { result } = renderHook(() => {
      const sources = useInsertSources();
      useForgetOnConnect();
      return sources;
    });

    act(() => useConnectionStore.of('').setState({ status: 'connected' }));

    expect(loads.styles).toHaveBeenCalledTimes(2);
    expect(loads.tags).toHaveBeenCalledTimes(2);
    expect(useStylesStore.of('').getState().status).toBe('loading');
    expect(useTagsStore.of('').getState().status).toBe('loading');
    expect(result.current.styles.kind).toBe('waiting');
  });

  it('未取得に戻ったときだけ取りに行き、ほかの変化では取りに行かない', () => {
    const loads = stubLoads();
    useConnectionStore.of('').setState({ status: 'connected' });
    renderHook(() => useInsertSources());
    expect(loads.styles).toHaveBeenCalledTimes(1);

    act(() => useStylesStore.of('').setState({ status: 'ready' }));
    act(() => useStylesStore.of('').setState({ editing: { name: 's' } }));
    expect(loads.styles).toHaveBeenCalledTimes(1);

    act(() => useStylesStore.of('').getState().invalidate());
    expect(loads.styles).toHaveBeenCalledTimes(2);
  });

  it('切れている間は、控えを捨てられても取りに行かない', () => {
    const loads = stubLoads();
    useConnectionStore.of('').setState({ status: 'connected' });
    renderHook(() => useInsertSources());
    act(() => useConnectionStore.of('').setState({ status: 'disconnected' }));

    act(() => useStylesStore.of('').getState().invalidate());
    expect(loads.styles).toHaveBeenCalledTimes(1);
  });
});
