import type { LoreEntry } from '@/chat/lore';
import type { PromptRole } from '@/chat/types';
import {
  depthOf,
  formatPosition,
  isPlace,
  placeOf,
  probabilityOf,
  withPlace,
} from '@/components/llm/dictionary/dictionary-entry-fields';
import { ENTRY_REST } from '@/components/llm/dictionary/dictionary-entry-grid';
import { DictionaryNumberField } from '@/components/llm/dictionary/DictionaryNumberField';
import { FIELD_XS } from '@/components/ui/field';
import { t } from '@/i18n';

const ROLES: readonly PromptRole[] = ['system', 'user', 'assistant'];

interface EntryFieldProps {
  readonly entry: LoreEntry;
  readonly onChange: (entry: LoreEntry) => void;
}

export function EntrySettingCells({ entry, onChange }: EntryFieldProps): React.ReactElement {
  return (
    <>
      <ProbabilityField entry={entry} onChange={onChange} />
      <PlaceField entry={entry} onChange={onChange} />
      {entry.depth === null ? (
        <>
          <span />
          <span />
        </>
      ) : (
        <>
          <PositionField entry={entry} onChange={onChange} />
          <RoleField entry={entry} onChange={onChange} />
        </>
      )}
      <SemanticField entry={entry} onChange={onChange} />
    </>
  );
}

export function EntrySettingLine({ entry, onChange }: EntryFieldProps): React.ReactElement {
  return (
    <div className={`${ENTRY_REST} flex flex-wrap items-center gap-x-3 gap-y-1`}>
      <Named name={t('llm.dictionary.probability')} width="w-14">
        <ProbabilityField entry={entry} onChange={onChange} />
      </Named>
      <Named name={t('llm.dictionary.placement')}>
        <PlaceField entry={entry} onChange={onChange} />
      </Named>
      {entry.depth === null ? null : (
        <>
          <Named name={t('llm.dictionary.depthValue')} width="w-14">
            <PositionField entry={entry} onChange={onChange} />
          </Named>
          <Named name={t('llm.dictionary.role')}>
            <RoleField entry={entry} onChange={onChange} />
          </Named>
        </>
      )}
      <Named name={t('llm.dictionary.semantic')}>
        <SemanticField entry={entry} onChange={onChange} />
      </Named>
    </div>
  );
}

function Named({
  name,
  width = '',
  children,
}: {
  readonly name: string;
  readonly width?: string;
  readonly children: React.ReactNode;
}): React.ReactElement {
  return (
    <label className="flex min-h-6 min-w-0 items-center gap-1.5">
      <span className="text-muted-foreground shrink-0">{name}</span>
      <span className={`flex min-w-0 ${width}`}>{children}</span>
    </label>
  );
}

function ProbabilityField({ entry, onChange }: EntryFieldProps): React.ReactElement {
  return (
    <DictionaryNumberField
      label={t('llm.dictionary.probability')}
      value={entry.probability}
      min={0}
      max={100}
      step={10}
      text={String}
      parse={probabilityOf}
      onCommit={(probability) => onChange({ ...entry, probability })}
    />
  );
}

function PlaceField({ entry, onChange }: EntryFieldProps): React.ReactElement {
  return (
    <select
      className={`${FIELD_XS} min-w-0`}
      value={placeOf(entry)}
      aria-label={t('llm.dictionary.placement')}
      onChange={(event) => {
        const next = event.target.value;
        if (isPlace(next)) onChange(withPlace(entry, next));
      }}
    >
      <option value="dictionary">{t('llm.dictionary.placeDictionary')}</option>
      <option value="historyStart">{t('llm.dictionary.placeHistoryStart')}</option>
      <option value="historyEnd">{t('llm.dictionary.placeHistoryEnd')}</option>
    </select>
  );
}

function PositionField({ entry, onChange }: EntryFieldProps): React.ReactElement | null {
  const depth = entry.depth;
  if (depth === null) return null;
  return (
    <DictionaryNumberField
      label={t('llm.dictionary.depthValue')}
      value={depth.depth}
      max={0}
      text={formatPosition}
      parse={depthOf}
      onCommit={(next) => onChange({ ...entry, depth: { ...depth, depth: next } })}
    />
  );
}

function RoleField({ entry, onChange }: EntryFieldProps): React.ReactElement | null {
  const depth = entry.depth;
  if (depth === null) return null;
  return (
    <select
      className={`${FIELD_XS} min-w-0`}
      value={depth.role}
      aria-label={t('llm.dictionary.role')}
      onChange={(event) => {
        const role = ROLES.find((item) => item === event.target.value);
        if (role !== undefined) onChange({ ...entry, depth: { ...depth, role } });
      }}
    >
      {ROLES.map((role) => (
        <option key={role} value={role}>
          {role}
        </option>
      ))}
    </select>
  );
}

function SemanticField({ entry, onChange }: EntryFieldProps): React.ReactElement {
  return (
    <input
      type="checkbox"
      className="justify-self-center"
      checked={entry.semantic}
      aria-label={t('llm.dictionary.semantic')}
      title={t('llm.dictionary.semanticHint')}
      onChange={(event) => onChange({ ...entry, semantic: event.target.checked })}
    />
  );
}
