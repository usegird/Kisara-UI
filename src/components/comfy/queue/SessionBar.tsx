import { SkipForward } from 'lucide-react';

import { t } from '@/i18n';
import { entryKeyOf } from '@/lib/text-entry';
import { useComfyTarget } from '@/hooks/comfy/use-comfy-target';
import { useRunHistoryStore } from '@/store/use-run-history-store';
import { useSettingsStore } from '@/store/use-settings-store';
import { activeSession, useTabsStore } from '@/store/use-tabs-store';

export function SessionBar(): React.ReactElement {
  const baseUrl = useComfyTarget();
  const session = useTabsStore(activeSession);
  const activeId = useTabsStore((state) => state.activeId);
  const renewSession = useTabsStore((state) => state.renewSession);
  const recording = useSettingsStore((state) => state.recordRunHistory);
  const sessionName = useRunHistoryStore((state) =>
    session === null ? '' : (state.sessionNames.get(session) ?? ''),
  );
  const setSessionName = useRunHistoryStore((state) => state.setSessionName);
  const onNameBlur = (value: string): void => {
    if (session !== null) void setSessionName(baseUrl, session, value);
  };
  const writeError = useRunHistoryStore((state) => state.writeError);
  const hint = recording ? t('queue.session.nameHint') : t('queue.session.off');

  return (
    <div className="flex items-center gap-1 px-1">
      <input
        key={`${session ?? ''}:${sessionName}`}
        type="text"
        className="border-input bg-background placeholder:text-muted-foreground h-6 min-w-0
          flex-1 rounded-md border px-2 text-2xs focus-visible:outline-2 disabled:opacity-60"
        aria-label={t('queue.session.name')}
        placeholder={session === null ? '' : t('queue.session.placeholder', { id: session })}
        title={writeError === null ? hint : t('history.panel.writeFailed', { error: writeError })}
        aria-invalid={writeError !== null}
        disabled={!recording || session === null}
        defaultValue={sessionName}
        onBlur={(event) => onNameBlur(event.currentTarget.value)}
        onKeyDown={(event) => {
          const key = entryKeyOf(event);
          if (key === 'commit') event.currentTarget.blur();
          if (key === 'cancel') {
            event.currentTarget.value = sessionName;
            event.currentTarget.blur();
          }
        }}
      />
      <button
        type="button"
        className="text-muted-foreground hover:text-foreground hover:bg-muted -m-px rounded-md p-[5px]
          focus-visible:outline-2 disabled:opacity-50"
        aria-label={t('queue.session.rotate')}
        title={t('queue.session.rotateHint')}
        disabled={session === null}
        onClick={() => renewSession(activeId)}
      >
        <SkipForward className="size-3.5" aria-hidden />
      </button>
    </div>
  );
}
