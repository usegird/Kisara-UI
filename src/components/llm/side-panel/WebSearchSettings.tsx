import { useId, useState } from 'react';

import {
  normalizeSearchEngine,
  SEARCH_ENGINES,
  searchEngineParts,
  WEB_CALLS,
  WEB_CONTENT_TOKENS,
  type SearchEngine,
} from '@/chat/web-tools';
import { CARD_BODY } from '@/components/llm/side-panel/extension-card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { field } from '@/components/ui/field';
import { t, type MessageKey } from '@/i18n';
import { entryKeyOf } from '@/lib/text-entry';
import { useSettingsStore } from '@/store/use-settings-store';
import { useWebSearchStore } from '@/store/use-web-search-store';

const SELECT = `${field({ size: 'xs', width: 'control' })} min-w-0`;
const ROWS =
  'grid gap-x-2 gap-y-1 text-xs @[14rem]:items-center ' +
  '@[14rem]:grid-cols-[max-content_minmax(0,max-content)]';
const NUMBER = field({ size: 'xs' });

const ENGINE_LABEL: Readonly<Record<string, MessageKey>> = {
  off: 'llm.settings.engineOff',
  auto: 'llm.settings.engineAuto',
  exa: 'llm.settings.engineExa',
  parallel: 'llm.settings.engineParallel',
  perplexity: 'llm.settings.enginePerplexity',
};

function engineName(engine: string): string {
  return t(ENGINE_LABEL[engine] ?? 'llm.settings.engineAuto');
}

function searchOptionName(option: SearchEngine): string {
  const { engine, mode } = searchEngineParts(option);
  if (engine === null) return engineName(option);
  return mode === null
    ? engineName(engine)
    : t('llm.settings.engineMode', { engine: engineName(engine), mode });
}

function EngineSelect({
  label,
  value,
  engines,
  nameOf,
  onChange,
}: {
  readonly label: string;
  readonly value: string;
  readonly engines: readonly string[];
  readonly nameOf: (engine: string) => string;
  readonly onChange: (value: string) => void;
}): React.ReactElement {
  const id = useId();
  return (
    <>
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        className={SELECT}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {engines.map((engine) => (
          <option key={engine} value={engine}>
            {nameOf(engine)}
          </option>
        ))}
      </select>
    </>
  );
}

function LimitField({
  label,
  saved,
  range,
  onCommit,
}: {
  readonly label: string;
  readonly saved: number;
  readonly range: { readonly min: number; readonly max: number };
  readonly onCommit: (value: number) => number;
}): React.ReactElement {
  const id = useId();
  const [value, setValue] = useState(String(saved));
  const commit = (): void => {
    const next = Number(value);
    if (value.trim() === '' || !Number.isFinite(next)) {
      setValue(String(saved));
      return;
    }
    setValue(String(onCommit(next)));
  };
  return (
    <>
      <label htmlFor={id} className="font-mono">
        {label}
      </label>
      <input
        id={id}
        type="number"
        className={`${NUMBER} w-24 tabular-nums`}
        min={range.min}
        max={range.max}
        step={1}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          const key = entryKeyOf(event);
          if (key === 'commit') commit();
          if (key === 'cancel') setValue(String(saved));
        }}
      />
    </>
  );
}

export function WebSearchSettings(): React.ReactElement {
  const headingId = useId();
  const hintId = useId();
  const enabled = useSettingsStore((state) => state.webSearchOn);
  const [asking, setAsking] = useState(false);
  const web = useWebSearchStore.getState();
  const onEnabledChange = (checked: boolean): void => {
    if (checked && !web.agreed) setAsking(true);
    else useSettingsStore.getState().setWebSearchOn(checked);
  };
  const search = useSettingsStore((state) => state.webSearchEngine);
  const calls = useSettingsStore((state) => state.webSearchMaxCalls);
  const tokens = useSettingsStore((state) => state.webFetchMaxTokens);
  const settings = useSettingsStore.getState();
  return (
    <section
      className="flex flex-col gap-2 rounded-md border p-2"
      aria-labelledby={headingId}
      aria-describedby={hintId}
    >
      <label className="flex items-center gap-1.5 text-sm font-medium">
        <input
          type="checkbox"
          checked={enabled}
          onChange={(event) => onEnabledChange(event.target.checked)}
        />
        <span id={headingId}>{t('llm.settings.webSearch')}</span>
      </label>
      <div className={CARD_BODY}>
        <p id={hintId} className="text-muted-foreground text-2xs">
          {t('llm.settings.webSearchHint')}
        </p>
        <div className="@container">
          <div className={ROWS}>
            <EngineSelect
              label={t('llm.settings.webTool')}
              value={search}
              engines={SEARCH_ENGINES}
              nameOf={(option) => searchOptionName(normalizeSearchEngine(option))}
              onChange={(next) => settings.setWebSearchEngine(normalizeSearchEngine(next))}
            />
            <LimitField
              label="max_tool_calls"
              saved={calls}
              range={WEB_CALLS}
              onCommit={(next) => {
                settings.setWebSearchMaxCalls(next);
                return useSettingsStore.getState().webSearchMaxCalls;
              }}
            />
            <LimitField
              label="max_content_tokens"
              saved={tokens}
              range={WEB_CONTENT_TOKENS}
              onCommit={(next) => {
                settings.setWebFetchMaxTokens(next);
                return useSettingsStore.getState().webFetchMaxTokens;
              }}
            />
          </div>
        </div>
      </div>
      <ConfirmDialog
        open={asking}
        title={t('llm.webSearch.confirmTitle')}
        description={t('llm.webSearch.confirmDescription')}
        confirmLabel={t('llm.webSearch.enable')}
        cancelLabel={t('llm.webSearch.cancel')}
        onConfirm={() => {
          setAsking(false);
          web.agree();
          useSettingsStore.getState().setWebSearchOn(true);
        }}
        onCancel={() => setAsking(false)}
      />
    </section>
  );
}
