import { useEffect } from 'react';

import { LORA_FOLDER } from '@/graph/model-files';
import { t, type MessageKey } from '@/i18n';
import { hostKeyOf } from '@/lib/remote-host';
import { useComfyTarget } from '@/hooks/comfy/use-comfy-target';
import { useConnectionStore } from '@/store/use-connection-store';
import { useModelFilesStore } from '@/store/use-model-files-store';
import { useStylesStore } from '@/store/use-styles-store';
import { useTagsStore } from '@/store/use-tags-store';
import { useWildcardsStore } from '@/store/use-wildcards-store';

export type SourceState =
  | { readonly kind: 'ready' }
  | { readonly kind: 'waiting' }
  | { readonly kind: 'failed'; readonly reason: string }
  | { readonly kind: 'unavailable'; readonly reason: string };

interface InsertSources {
  readonly lora: SourceState;
  readonly styles: SourceState;
  readonly wildcards: SourceState;
  readonly tags: SourceState;
}

const READY: SourceState = { kind: 'ready' };
const WAITING: SourceState = { kind: 'waiting' };

function unavailable(reason: string): SourceState {
  return { kind: 'unavailable', reason };
}

export function useInsertSources(): InsertSources {
  const baseUrl = useComfyTarget();
  const connected = useConnectionStore((state) => state.status === 'connected');

  const loraStatus = useModelFilesStore((state) => state.folders.get(LORA_FOLDER)?.status);
  const loraHeld = useModelFilesStore(
    (state) => (state.folders.get(LORA_FOLDER)?.files.length ?? 0) > 0,
  );
  const stylesHeld = useStylesStore((state) => state.tableHost === hostKeyOf(baseUrl));
  const wildcardsHeld = useWildcardsStore(
    (state) => state.baseUrl === baseUrl && state.names.length > 0,
  );
  const tagsHeld = useTagsStore((state) => state.sourcesHost === hostKeyOf(baseUrl));
  const ensureModels = useModelFilesStore((state) => state.ensure);
  const stylesStatus = useStylesStore((state) => state.status);
  const loadStyles = useStylesStore((state) => state.load);
  const wildcardsStatus = useWildcardsStore((state) =>
    state.baseUrl === baseUrl ? state.status : 'idle',
  );
  const ensureWildcards = useWildcardsStore((state) => state.ensure);
  const tagsStatus = useTagsStore((state) => state.status);
  const loadTags = useTagsStore((state) => state.load);

  useEffect(() => {
    if (!connected) return;
    const fetchLists = (): void => {
      if (useStylesStore.of(baseUrl).getState().status === 'idle') void loadStyles(baseUrl);
      if (useTagsStore.of(baseUrl).getState().status === 'idle') void loadTags(baseUrl);
      void ensureWildcards(baseUrl);
      void ensureModels(baseUrl, LORA_FOLDER);
    };
    fetchLists();
    const unsubscribes = [
      useStylesStore.of(baseUrl).subscribe(whenReset((state) => state.status, fetchLists)),
      useTagsStore.of(baseUrl).subscribe(whenReset((state) => state.status, fetchLists)),
      useWildcardsStore.of(baseUrl).subscribe(whenReset((state) => state.status, fetchLists)),
      useModelFilesStore.of(baseUrl).subscribe(
        whenReset((state) => state.folders.get(LORA_FOLDER)?.status, fetchLists),
      ),
    ];
    return () => {
      for (const unsubscribe of unsubscribes) unsubscribe();
    };
  }, [connected, baseUrl, loadStyles, loadTags, ensureWildcards, ensureModels]);

  if (!connected) {
    const offline = unavailable(t('insertBar.sources.offline'));
    return { lora: offline, styles: offline, wildcards: offline, tags: offline };
  }

  return {
    lora:
      loraStatus === 'unavailable'
        ? unavailable(t('insertBar.sources.loraNoRoute'))
        : sourceOf(loraStatus, loraHeld, 'insertBar.sources.loraUnavailable'),
    styles: sourceOf(stylesStatus, stylesHeld, 'insertBar.sources.stylesUnavailable'),
    wildcards:
      wildcardsStatus === 'unavailable'
        ? unavailable(t('insertBar.sources.wildcardsNoRoute'))
        : sourceOf(wildcardsStatus, wildcardsHeld, 'insertBar.sources.wildcardsFailed'),
    tags: sourceOf(tagsStatus, tagsHeld, 'insertBar.sources.tagsUnavailable'),
  };
}

function whenReset<S>(
  statusOf: (state: S) => string | undefined,
  run: () => void,
): (state: S, previous: S) => void {
  return (state, previous) => {
    if (statusOf(state) === 'idle' && statusOf(previous) !== 'idle') run();
  };
}

function sourceOf(status: string | undefined, held: boolean, failed: MessageKey): SourceState {
  if (status === 'error') return { kind: 'failed', reason: t(failed) };
  if (status === 'ready' || status === 'saving' || held) return READY;
  return WAITING;
}
