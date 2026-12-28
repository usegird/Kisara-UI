import { useId } from 'react';

import { SETTING_HEADING_CLASS } from '@/components/ui/appearance-fields';
import { field } from '@/components/ui/field';
import { t } from '@/i18n';
import { TRACE_LEVELS, type TraceArea } from '@/lib/trace';
import { useDiagnosticsDialogStore } from '@/store/use-diagnostics-dialog-store';
import { useSettingsStore } from '@/store/use-settings-store';

const SELECT = field({ size: 'xs', width: 'control' });
const LINK =
  'text-muted-foreground hover:text-foreground self-start px-1 text-xs underline underline-offset-2';

export function DiagnosticsFields({ area }: { readonly area: TraceArea }): React.ReactElement {
  const id = useId();
  const level = useSettingsStore((state) => state.traceLevels[area]);
  const setTraceLevel = useSettingsStore((state) => state.setTraceLevel);
  const openDiagnostics = useDiagnosticsDialogStore((state) => state.open);
  return (
    <>
      <label className={SETTING_HEADING_CLASS} htmlFor={id}>
        {t('settings.diagnostics.heading')}
      </label>
      <p className="text-muted-foreground px-1">{t('settings.diagnostics.note')}</p>
      <select
        id={id}
        className={SELECT}
        value={level}
        onChange={(event) => {
          const picked = TRACE_LEVELS.find((option) => option === event.target.value);
          if (picked !== undefined) setTraceLevel(area, picked);
        }}
      >
        {TRACE_LEVELS.map((option) => (
          <option key={option} value={option}>
            {t(`settings.diagnostics.level.${option}`)}
          </option>
        ))}
      </select>
      <button type="button" className={LINK} onClick={openDiagnostics}>
        {t('settings.diagnostics.open')}
      </button>
    </>
  );
}
