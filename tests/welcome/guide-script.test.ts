// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';

import { LOCALE_KEY } from '@/i18n/locales';
import { moveTo } from '@/welcome/paths';

import { stubMediaQuery } from '../helpers/dom';

vi.mock('@/welcome/paths', async (original) => ({
  ...(await original<typeof import('@/welcome/paths')>()),
  moveTo: vi.fn(),
}));

async function open(body: string): Promise<void> {
  document.body.innerHTML = body;
  vi.resetModules();
  await import('@/welcome/guide');
}

beforeEach(() => {
  localStorage.clear();
  vi.mocked(moveTo).mockClear();
  stubMediaQuery('(prefers-color-scheme: dark)', true);
});

it('言語の付かないアドレスは、残した言語の目次へ移る', async () => {
  localStorage.setItem(LOCALE_KEY, 'ja');
  await open('<main data-guide-languages></main>');
  expect(moveTo).toHaveBeenCalledWith('/guide/ja/', 'replace');
});

it('文書の無い言語では英語の目次へ移る', async () => {
  localStorage.setItem(LOCALE_KEY, 'zh-Hans');
  await open('<main data-guide-languages></main>');
  expect(moveTo).toHaveBeenCalledWith('/guide/en/', 'replace');
});

it('OS の配色がダークなら、ダークの組で描く', async () => {
  await open('<main></main>');
  expect(document.documentElement.classList.contains('dark')).toBe(true);
});

it('名指しで開いた言語の頁は動かさない', async () => {
  localStorage.setItem(LOCALE_KEY, 'ja');
  await open('<main></main>');
  expect(moveTo).not.toHaveBeenCalled();
});
