import { SettingNumberInput } from '@/components/ui/setting-number-input';
import { t } from '@/i18n';
import {
  normalizeRunHistoryLimit,
  RUN_HISTORY_LIMIT_MAX,
  RUN_HISTORY_LIMIT_MIN,
} from '@/store/settings-fields/run-history-limit';
import { useSettingsStore } from '@/store/use-settings-store';

const LIMIT_STEP = 10;

export interface RunHistoryLimitFieldProps {
  readonly id: string;
}

export function RunHistoryLimitField({ id }: RunHistoryLimitFieldProps): React.ReactElement {
  const limit = useSettingsStore((state) => state.runHistoryLimit);
  const setLimit = useSettingsStore((state) => state.setRunHistoryLimit);
  return (
    <SettingNumberInput
      id={id}
      value={limit}
      min={RUN_HISTORY_LIMIT_MIN}
      max={RUN_HISTORY_LIMIT_MAX}
      step={LIMIT_STEP}
      onChange={(next) => setLimit(normalizeRunHistoryLimit(next))}
      ariaLabel={t('settings.runHistory.limitLabel')}
      className="border-input bg-background w-20 rounded-md border px-2 py-1 text-xs tabular-nums"
    />
  );
}
