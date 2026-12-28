import { create } from 'zustand';

import { isOpenRouter } from '@/chat/openrouter';
import {
  availableWebModes,
  webToolsOf,
  type WebMode,
  type WebSettings,
  type WebTools,
} from '@/chat/web-tools';
import { useSettingsStore } from '@/store/use-settings-store';

interface WebSearchState {
  readonly agreed: boolean;
  readonly agree: () => void;
}

function currentWebSettings(): WebSettings {
  const settings = useSettingsStore.getState();
  return {
    search: settings.webSearchEngine,
    calls: settings.webSearchMaxCalls,
    contentTokens: settings.webFetchMaxTokens,
  };
}

export function webModesFor(baseUrl: string, settings: WebSettings): WebMode[] {
  return isOpenRouter(baseUrl) ? availableWebModes(settings) : [];
}

export function webToolsFor(baseUrl: string): WebTools | null {
  return webToolsWith(baseUrl, useSettingsStore.getState().webSearchOn, currentWebSettings());
}

export function webToolsWith(
  baseUrl: string,
  enabled: boolean,
  settings: WebSettings,
): WebTools | null {
  if (!enabled || !webModesFor(baseUrl, settings).includes('search')) return null;
  return webToolsOf('search', settings);
}

export const useWebSearchStore = create<WebSearchState>()((set) => ({
  agreed: false,
  agree: () => set({ agreed: true }),
}));
