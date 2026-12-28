import { useEffect, useRef } from 'react';

import { useComfyTarget } from '@/hooks/comfy/use-comfy-target';
import { isRemoteHost } from '@/lib/remote-host';
import { trimBaseUrl } from '@/lib/url-history';
import { timeoutMessage } from '@/queue/execution';
import { useComfyConnectDialogStore } from '@/store/use-comfy-connect-dialog-store';
import { useComfyTargetsStore } from '@/store/use-comfy-targets-store';
import { selectReachable, useConnectionStore } from '@/store/use-connection-store';
import { useDefinitionsStore } from '@/store/use-definitions-store';
import { useExecutionStore } from '@/store/use-execution-store';
import { useModelFilesStore } from '@/store/use-model-files-store';
import { useModelNotesStore } from '@/store/use-model-notes-store';
import { useModelSourcesStore } from '@/store/use-model-sources-store';
import { useSettingsStore } from '@/store/use-settings-store';
import { useStylesStore } from '@/store/use-styles-store';
import { useTabsStore } from '@/store/use-tabs-store';
import { useTagsStore } from '@/store/use-tags-store';
import {
  comfyRemoteAgreed,
  isAccepted,
  termsAccepted,
  useTermsStore,
} from '@/store/use-terms-store';
import { useWildcardsStore } from '@/store/use-wildcards-store';

export const RECONNECT_PAUSE_MS = 1000;

function forgetConnectionLists(url: string): void {
  useModelFilesStore.of(url).getState().invalidate();
  useStylesStore.of(url).getState().invalidate();
  useTagsStore.of(url).getState().invalidate();
  useWildcardsStore.of(url).getState().invalidate();
  useModelNotesStore.of(url).getState().invalidate();
  useModelSourcesStore.of(url).getState().invalidate();
}

async function connectTarget(url: string): Promise<void> {
  if (url.length === 0 || !termsAccepted()) return;
  if (isRemoteHost(url) && !comfyRemoteAgreed()) {
    useComfyConnectDialogStore.getState().askRemote(url);
    return;
  }
  useComfyTargetsStore.getState().ensure(url);
  const connection = useConnectionStore.of(url);
  if (connection.getState().pausing) return;
  const again = connection.getState().status === 'connected';
  if (again) {
    connection.getState().pause();
    forgetConnectionLists(url);
    await new Promise((resolve) => setTimeout(resolve, RECONNECT_PAUSE_MS));
    connection.getState().resume();
  }
  if (!(await connection.getState().probe(url))) return;
  const settings = useSettingsStore.getState();
  settings.setBaseUrl(url);
  settings.rememberBaseUrl(url);
  useComfyConnectDialogStore.getState().connected();
  await useDefinitionsStore.of(url).getState().load(url);
}

interface ComfyConnection {
  readonly connect: (target?: string) => Promise<void>;
  readonly disconnect: (url: string) => void;
  readonly connected: boolean;
  readonly busy: boolean;
}

export function useComfyConnect(): ComfyConnection {
  const shown = useComfyTarget();
  const status = useConnectionStore((state) => state.status);
  const pausing = useConnectionStore((state) => state.pausing);
  const definitionsStatus = useDefinitionsStore((state) => state.status);

  const connect = async (target?: string): Promise<void> => {
    const url = trimBaseUrl(target ?? shown);
    if (url.length === 0) return;
    const tabs = useTabsStore.getState();
    tabs.setTabComfyUrl(tabs.activeId, url);
    const active = tabs.tabs.find((tab) => tab.id === tabs.activeId);
    if (active?.kind === 'chat') useSettingsStore.getState().setLlmComfyBaseUrl(url);
    if (
      url !== trimBaseUrl(shown) &&
      useConnectionStore.of(url).getState().status === 'connected'
    ) {
      useSettingsStore.getState().setBaseUrl(url);
      return;
    }
    await connectTarget(url);
  };

  const disconnect = (url: string): void => {
    useExecutionStore.of(url).getState().markUnknown(timeoutMessage('closed'));
    useConnectionStore.of(url).getState().disconnect();
  };

  return {
    connect,
    disconnect,
    connected: status === 'connected',
    busy: pausing || status === 'connecting' || definitionsStatus === 'loading',
  };
}

export function useComfyConnection(): ComfyConnection {
  const connection = useComfyConnect();
  const accepted = useTermsStore((state) => isAccepted(state.accepted));
  const urls = useComfyTargetsStore((state) => state.urls);
  const tried = useRef(new Set<string>());
  const markedAutoTried = useRef(false);
  useEffect(() => {
    if (!accepted) return;
    for (const url of urls) {
      if (tried.current.has(url)) continue;
      tried.current.add(url);
      void connectTarget(url);
    }
    if (markedAutoTried.current) return;
    markedAutoTried.current = true;
    useComfyConnectDialogStore.getState().markAutoTried();
  }, [accepted, urls]);

  useEffect(() => {
    const unsubscribes = new Map<string, () => void>();
    const watch = (url: string): void => {
      if (unsubscribes.has(url)) return;
      unsubscribes.set(
        url,
        useConnectionStore.of(url).subscribe((state, previous) => {
          if (selectReachable(state) && !selectReachable(previous)) forgetConnectionLists(url);
        }),
      );
    };
    for (const url of urls) watch(url);
    return () => {
      for (const unsubscribe of unsubscribes.values()) unsubscribe();
    };
  }, [urls]);

  return connection;
}
