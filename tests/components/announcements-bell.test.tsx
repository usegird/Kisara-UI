// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AnnouncementsBell } from '@/components/app/AnnouncementsBell';
import type { Announcement } from '@/port/announcement-port';
import { installAnnouncementPort } from '@/store/ports/announcement-port';
import { useAnnouncementsStore } from '@/store/use-announcements-store';
import { useSettingsStore } from '@/store/use-settings-store';
import { useTermsStore } from '@/store/use-terms-store';

const NEWS: Announcement = {
  id: 2,
  date: '2026-01-01',
  title: { en: 'Title', ja: '題' },
  body: { en: 'English only' },
};

let clock = 0;

function serve(items: readonly Announcement[] | null): ReturnType<typeof vi.fn> {
  const list = vi.fn(() => Promise.resolve(items));
  installAnnouncementPort({ list });
  return list;
}

beforeEach(() => {
  clock += 60_000;
  vi.spyOn(Date, 'now').mockReturnValue(clock);
  useAnnouncementsStore.setState({ items: null, failed: false });
  useSettingsStore.setState({ announcementReadId: 0, dialogLayouts: {} });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('お知らせのベル', () => {
  it('未読があれば点を付け、開くと画面の言語（無ければ英語）で読めて点が消える', async () => {
    serve([NEWS]);
    render(<AnnouncementsBell />);
    fireEvent.click(await screen.findByRole('button', { name: '未読のお知らせを読む' }));
    expect(await screen.findByText('題')).toBeTruthy();
    expect(screen.getByText('English only')).toBeTruthy();
    await waitFor(() => expect(useSettingsStore.getState().announcementReadId).toBe(2));
    expect(document.querySelector('[data-unread]')).toBeNull();
  });

  it('読んだ番号までしか無ければ点を付けない', async () => {
    useSettingsStore.setState({ announcementReadId: 2 });
    serve([NEWS]);
    render(<AnnouncementsBell />);
    await waitFor(() => expect(useAnnouncementsStore.getState().items).toHaveLength(1));
    expect(screen.getByRole('button', { name: 'お知らせを読む' })).toBeTruthy();
  });

  it.each([
    ['1 件も無い', [], 'お知らせはありません。'],
    ['取れなかった', null, 'お知らせを読み込めませんでした。'],
  ])('%sときは、そのことを出す', async (_, items, text) => {
    serve(items);
    render(<AnnouncementsBell />);
    fireEvent.click(screen.getByRole('button', { name: 'お知らせを読む' }));
    expect(await screen.findByText(text)).toBeTruthy();
    expect(useSettingsStore.getState().announcementReadId).toBe(0);
  });

  it('利用規約に同意するまで取りに行かない', async () => {
    useTermsStore.setState({ accepted: null });
    const list = serve([NEWS]);
    render(<AnnouncementsBell />);
    await waitFor(() => expect(useAnnouncementsStore.getState().failed).toBe(true));
    expect(list).not.toHaveBeenCalled();
  });
});
