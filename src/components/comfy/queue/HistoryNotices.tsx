import { t } from '@/i18n';

export interface HistoryNoticesProps {
  readonly recording: boolean;
  readonly onEnableRecording: () => void;
  readonly error: string | null;
  readonly writeError: string | null;
}

export function HistoryNotices({
  recording,
  onEnableRecording,
  error,
  writeError,
}: HistoryNoticesProps): React.ReactElement {
  return (
    <>
      {recording ? null : (
        <p className="text-muted-foreground px-1 text-2xs">
          {t('history.panel.notRecording')}{' '}
          <button
            type="button"
            className="text-foreground underline underline-offset-2 hover:no-underline
              focus-visible:outline-2"
            onClick={onEnableRecording}
          >
            {t('history.panel.enableRecording')}
          </button>
        </p>
      )}
      {error !== null ? (
        <p className="text-destructive truncate px-1 text-2xs" title={error}>
          {t('history.panel.fetchFailed', { error })}
        </p>
      ) : null}
      {writeError === null ? null : (
        <p className="text-destructive truncate px-1 text-2xs" title={writeError}>
          {t('history.panel.writeFailed', { error: writeError })}
        </p>
      )}
    </>
  );
}
