import { vi } from 'vitest';
import { useStore } from 'zustand';

import { useComfyTarget } from '@/hooks/comfy/use-comfy-target';
import { installPlacedTarget } from '@/store/kit/target-scoped';

const OTHER_TARGET = vi.hoisted(() => 'http://other-target.test');

vi.mock('@/store/kit/target-key', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/store/kit/target-key')>();
  return {
    storeKeyOf: (url: string) =>
      (globalThis as { __separateTargets?: boolean }).__separateTargets === true
        ? actual.storeKeyOf(url)
        : url === OTHER_TARGET
          ? OTHER_TARGET
          : '',
  };
});

vi.mock('@/store/kit/target-scoped', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/store/kit/target-scoped')>();
  const createTargetScoped: typeof actual.createTargetScoped = (create) => {
    const scoped = actual.createTargetScoped(create);
    let prepared = false;
    const of: typeof scoped.of = (url) => {
      if (!prepared) {
        prepared = true;
        scoped.of(OTHER_TARGET);
      }
      return scoped.of(url);
    };
    const useOf: typeof scoped.useOf = (url, selector) => useStore(of(url), selector);
    const useScoped = <T>(selector: Parameters<typeof scoped<T>>[0]): T => {
      of('');
      return scoped(selector);
    };
    return Object.assign(useScoped, { ...scoped, of, useOf });
  };
  return { ...actual, createTargetScoped };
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
