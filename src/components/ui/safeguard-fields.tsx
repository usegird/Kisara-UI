import { useId } from 'react';

import { SETTING_HEADING_CLASS } from '@/components/ui/appearance-fields';
import { field } from '@/components/ui/field';
import { t, type MessageKey } from '@/i18n';
import { formatNumber } from '@/i18n/format';
import { SAFEGUARD_KEYS, type Safeguards } from '@/store/settings-fields/safeguards';
import { useSettingsStore } from '@/store/use-settings-store';

const VALUE = `${field({ size: 'xs' })} w-24 text-right tabular-nums`;

const LABEL_KEYS = {
  repeatFailureLimit: 'settings.safeguards.repeatFailureLimit',
  repeatMinIntervalMs: 'settings.safeguards.repeatMinIntervalMs',
  repeatMaxRuns: 'settings.safeguards.repeatMaxRuns',
  llmRequestInputMax: 'settings.safeguards.llmRequestInputMax',
  llmWindowMinutes: 'settings.safeguards.llmWindowMinutes',
  llmWindowOutputLimit: 'settings.safeguards.llmWindowOutputLimit',
  llmWindowInputLimit: 'settings.safeguards.llmWindowInputLimit',
  llmSilentMinutes: 'settings.safeguards.llmSilentMinutes',
  llmToolRoundMax: 'settings.safeguards.llmToolRoundMax',
  toolAutoRunMax: 'settings.safeguards.toolAutoRunMax',
} as const satisfies Record<keyof Safeguards, MessageKey>;

export function SafeguardFields(): React.ReactElement {
  const id = useId();
  const safeguards = useSettingsStore((state) => state.safeguards);
  return (
    <>
      <span className={SETTING_HEADING_CLASS}>{t('settings.safeguards.heading')}</span>
      <details className="text-muted-foreground px-1">
        <summary className="cursor-pointer select-none">{t('settings.safeguards.show')}</summary>
        <p className="mt-1">{t('settings.safeguards.note')}</p>
        <div className="mt-1 grid grid-cols-[1fr_auto] items-center gap-x-2 gap-y-1">
          {SAFEGUARD_KEYS.map((key) => (
            <SafeguardRow key={key} id={`${id}-${key}`} label={t(LABEL_KEYS[key])}>
              {safeguards[key]}
            </SafeguardRow>
          ))}
        </div>
      </details>
    </>
  );
}

function SafeguardRow({
  id,
  label,
  children,
}: {
  readonly id: string;
  readonly label: string;
  readonly children: number;
}): React.ReactElement {
  return (
    <>
      <label className="text-muted-foreground" htmlFor={id}>
        {label}
      </label>
      <input id={id} className={VALUE} value={formatNumber(children)} readOnly />
    </>
  );
}
