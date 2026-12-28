import { finiteNumber, isRecord, isUnknownArray } from '@/lib/guards';
import type { Announcement, AnnouncementPort, LocalizedText } from '@/port/announcement-port';

const ANNOUNCEMENTS_PATH = '/announcements.json';

export function createAnnouncementPort(): AnnouncementPort {
  return {
    list: async () => {
      try {
        const response = await globalThis.fetch(ANNOUNCEMENTS_PATH, {
          cache: 'no-cache',
          credentials: 'omit',
        });
        if (!response.ok) return null;
        return parseAnnouncements(await response.json());
      } catch {
        return null;
      }
    },
  };
}

export function parseAnnouncements(raw: unknown): readonly Announcement[] | null {
  if (!isUnknownArray(raw)) return null;
  return raw
    .map(parseAnnouncement)
    .filter((item) => item !== null)
    .sort((a, b) => b.id - a.id);
}

function parseAnnouncement(raw: unknown): Announcement | null {
  if (!isRecord(raw)) return null;
  const id = finiteNumber(raw['id']);
  const title = localizedText(raw['title']);
  const body = localizedText(raw['body']);
  const { date } = raw;
  if (id === null || title === null || body === null || typeof date !== 'string') return null;
  return { id, date, title, body };
}

function localizedText(raw: unknown): LocalizedText | null {
  if (!isRecord(raw)) return null;
  const { en } = raw;
  if (typeof en !== 'string') return null;
  const texts = Object.entries(raw).filter(
    (entry): entry is [string, string] => typeof entry[1] === 'string',
  );
  return { ...Object.fromEntries(texts), en };
}
