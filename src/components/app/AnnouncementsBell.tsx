import { Bell } from 'lucide-react';
import { useEffect, useState } from 'react';

import { DOCUMENT_TEXT_CLASS, DocumentBody, DocumentDialog } from '@/components/ui/document-body';
import { activeLocale, t } from '@/i18n';
import { guardPress } from '@/lib/press-guard';
import type { LocalizedText } from '@/port/announcement-port';
import { newestId, useAnnouncementsStore } from '@/store/use-announcements-store';
import { useSettingsStore } from '@/store/use-settings-store';

export function AnnouncementsBell(): React.ReactElement {
  const [open, setOpen] = useState(false);
  const newest = useAnnouncementsStore((state) => newestId(state.items));
  const unread = useSettingsStore((state) => newest > state.announcementReadId);
  const label = unread ? t('app.announcements.openUnread') : t('app.announcements.open');

  useEffect(() => {
    void useAnnouncementsStore.getState().load();
  }, []);

  return (
    <>
      <button
        type="button"
        className="text-muted-foreground hover:text-foreground hover:bg-muted relative top-0.5
          flex size-6 shrink-0 items-center justify-center rounded focus-visible:outline-2"
        aria-label={label}
        aria-haspopup="dialog"
        title={label}
        onClick={guardPress('announcements', () => {
          setOpen(true);
          void useAnnouncementsStore.getState().read();
        })}
      >
        <Bell className="size-4" aria-hidden />
        {unread ? (
          <span
            aria-hidden
            data-unread
            className="bg-destructive absolute top-0.5 right-0.5 size-2 rounded-full"
          />
        ) : null}
      </button>
      <DocumentDialog
        id="announcements"
        open={open}
        onOpenChange={setOpen}
        title={t('app.announcements.title')}
      >
        <AnnouncementList />
      </DocumentDialog>
    </>
  );
}

function AnnouncementList(): React.ReactElement {
  const items = useAnnouncementsStore((state) => state.items);
  const failed = useAnnouncementsStore((state) => state.failed);
  return (
    <div className="flex flex-col gap-6">
      <p role="status" className={`${DOCUMENT_TEXT_CLASS} empty:hidden`}>
        {statusText(items?.length ?? null, failed)}
      </p>
      {items?.map((item) => (
        <article key={item.id} className="flex flex-col gap-1">
          <h3 className="text-sm font-semibold">{textFor(item.title)}</h3>
          <time dateTime={item.date} className="text-muted-foreground text-xs tabular-nums">
            {item.date}
          </time>
          <DocumentBody text={textFor(item.body)} />
        </article>
      ))}
    </div>
  );
}

function statusText(count: number | null, failed: boolean): string | null {
  if (failed) return t('app.announcements.failed');
  if (count === null) return t('app.announcements.loading');
  return count === 0 ? t('app.announcements.empty') : null;
}

function textFor(text: LocalizedText): string {
  return text[activeLocale()] ?? text.en;
}
