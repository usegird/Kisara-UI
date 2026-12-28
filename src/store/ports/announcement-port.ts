import type { AnnouncementPort } from '@/port/announcement-port';
import { guardAnnouncementPort } from '@/store/ports/network-consent';

let current: AnnouncementPort | null = null;

export function installAnnouncementPort(port: AnnouncementPort): void {
  current = guardAnnouncementPort(port);
}

export function announcementPort(): AnnouncementPort {
  if (current === null) {
    throw new Error('AnnouncementPort is not installed (call installAnnouncementPort first)');
  }
  return current;
}
