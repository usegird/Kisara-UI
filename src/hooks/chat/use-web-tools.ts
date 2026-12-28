import type { WebTools } from '@/chat/web-tools';
import { useLlmTarget } from '@/hooks/chat/use-llm-target';
import { useLlmProfilesStore } from '@/store/use-llm-profiles-store';
import { useSettingsStore } from '@/store/use-settings-store';
import { webToolsWith } from '@/store/use-web-search-store';

export function useWebTools(): WebTools | null {
  const { profileId } = useLlmTarget();
  const baseUrl = useLlmProfilesStore(
    (state) => state.profiles.find((item) => item.id === profileId)?.baseUrl ?? '',
  );
  const enabled = useSettingsStore((state) => state.webSearchOn);
  const search = useSettingsStore((state) => state.webSearchEngine);
  const calls = useSettingsStore((state) => state.webSearchMaxCalls);
  const contentTokens = useSettingsStore((state) => state.webFetchMaxTokens);
  return webToolsWith(baseUrl, enabled, { search, calls, contentTokens });
}
