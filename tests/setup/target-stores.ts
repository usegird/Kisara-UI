import { vi } from 'vitest';

import { useComfyTarget } from '@/hooks/comfy/use-comfy-target';
import { installPlacedTarget } from '@/store/kit/target-scoped';

vi.mock('@/store/kit/target-key', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/store/kit/target-key')>();
  return {
    storeKeyOf: (url: string) =>
      (globalThis as { __separateTargets?: boolean }).__separateTargets === true
        ? actual.storeKeyOf(url)
        : '',
  };
});

vi.mock('@/hooks/comfy/use-comfy-target', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/hooks/comfy/use-comfy-target')>();
  const { use } = await import('react');
  const { useSettingsStore } = await import('@/store/use-settings-store');
  return {
    ...actual,
    useComfyTarget: (): string => {
      const placed = use(actual.ComfyTargetContext);
      const fallback = useSettingsStore((state) => state.baseUrl);
      return placed.length > 0 ? placed : fallback;
    },
  };
});

installPlacedTarget(useComfyTarget);
