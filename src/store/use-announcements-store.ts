import { create } from 'zustand';

import type { Announcement } from '@/port/announcement-port';
import { announcementPort } from '@/store/ports/announcement-port';
import { useSettingsStore } from '@/store/use-settings-store';

interface AnnouncementsState {
  readonly items: readonly Announcement[] | null;
  readonly failed: boolean;
  readonly load: () => Promise<void>;
  readonly read: () => Promise<void>;
}

export const useAnnouncementsStore = create<AnnouncementsState>()((set, get) => ({
  items: null,
  failed: false,
  load: async () => {
    const items = await announcementPort().list();
    set(items === null ? { failed: true } : { items, failed: false });
  },
  read: async () => {
    await get().load();
    const newest = newestId(get().items);
    const { announcementReadId, setAnnouncementReadId } = useSettingsStore.getState();
    if (newest > announcementReadId) setAnnouncementReadId(newest);
  },
}));

export function newestId(items: readonly Announcement[] | null): number {
  return items?.[0]?.id ?? 0;
}
