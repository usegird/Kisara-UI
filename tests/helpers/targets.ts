import { useComfyTargetsStore } from '@/store/use-comfy-targets-store';
import { useSettingsStore } from '@/store/use-settings-store';
import { useTabsStore } from '@/store/use-tabs-store';

export function separateTargetStores(on: boolean): void {
  (globalThis as { __separateTargets?: boolean }).__separateTargets = on;
}

export function resetTabComfyUrls(): void {
  const { baseUrl } = useSettingsStore.getState();
  useComfyTargetsStore.setState({ urls: [] });
  const { tabs } = useTabsStore.getState();
  useTabsStore.setState({ tabs: tabs.map((tab) => ({ ...tab, comfyUrl: baseUrl })) });
}
