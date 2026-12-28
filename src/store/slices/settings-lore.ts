import type { StateCreator } from 'zustand';

import { normalizingSetterOf, setterOf } from '@/store/settings-fields/settings-table';
import type { SettingsState } from '@/store/use-settings-store';

type SettingsLoreActions = Pick<
  SettingsState,
  | 'setLoreSemantic'
  | 'setLoreSemanticLimit'
  | 'setWebSearchOn'
  | 'setWebSearchEngine'
  | 'setWebSearchMaxCalls'
  | 'setWebFetchMaxTokens'
>;

export const createSettingsLoreSlice: StateCreator<
  SettingsState,
  [['zustand/persist', unknown]],
  [],
  SettingsLoreActions
> = (set) => ({
  setLoreSemantic: setterOf(set, 'loreSemantic'),
  setLoreSemanticLimit: normalizingSetterOf(set, 'loreSemanticLimit'),
  setWebSearchOn: setterOf(set, 'webSearchOn'),
  setWebSearchEngine: setterOf(set, 'webSearchEngine'),
  setWebSearchMaxCalls: normalizingSetterOf(set, 'webSearchMaxCalls'),
  setWebFetchMaxTokens: normalizingSetterOf(set, 'webFetchMaxTokens'),
});
