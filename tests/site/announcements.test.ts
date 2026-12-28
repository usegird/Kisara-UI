import { afterEach, describe, expect, it, vi } from 'vitest';

import { createAnnouncementPort, parseAnnouncements } from '@/site/announcements';

const item = (id: number): unknown => ({
  id,
  date: '2026-01-01',
  title: { en: `T${String(id)}` },
  body: { en: 'B', ja: '本文' },
});

afterEach(() => vi.unstubAllGlobals());

describe('お知らせのファイル', () => {
  it('番号の大きい順に並べ、英語の無い項目と形の合わない項目を落とす', () => {
    const noEnglish = { id: 9, date: '2026-01-01', title: { ja: '題' }, body: { en: 'B' } };
    const parsed = parseAnnouncements([item(1), noEnglish, null, item(3)]);
    expect(parsed?.map(({ id }) => id)).toEqual([3, 1]);
    expect(parsed?.[0]?.body).toEqual({ en: 'B', ja: '本文' });
  });

  it('配列でなければ null', () => {
    expect(parseAnnouncements({})).toBeNull();
  });

  it.each([
    ['見つからない', () => Promise.resolve(new Response('', { status: 404 }))],
    ['JSON でない', () => Promise.resolve(new Response('<!doctype html>'))],
    ['届かない', () => Promise.reject(new TypeError('fetch failed'))],
  ])('%sときは null', async (_, fetch) => {
    vi.stubGlobal('fetch', fetch);
    expect(await createAnnouncementPort().list()).toBeNull();
  });
});
