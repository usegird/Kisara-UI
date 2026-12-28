import { useState } from 'react';

import { StepSwitch } from '@/components/llm/message/StepSwitch';
import { CopyButton } from '@/components/ui/copy-button';
import { dialogControl } from '@/components/ui/dialog-control';
import { t } from '@/i18n';
import { cn } from '@/lib/utils';

const CHOICE_CLASS = cn(dialogControl({ kind: 'choice' }), 'min-w-0 py-1');

interface RawDataEntry {
  readonly id: number;
  readonly at: number;
}

interface RawDataGroup<T extends RawDataEntry> {
  readonly index: number;
  readonly entries: readonly T[];
}

export interface RawDataBodyProps<T extends RawDataEntry> {
  readonly candidates: readonly (readonly T[] | undefined)[];
  readonly selected: number;
  readonly copyLabel: string;
  readonly textOf: (entry: T) => string;
  readonly shownTextOf?: ((entry: T) => string) | undefined;
  readonly noteOf?: ((entry: T) => string | null) | undefined;
}

export function RawDataBody<T extends RawDataEntry>({
  candidates,
  selected,
  copyLabel,
  textOf,
  shownTextOf = textOf,
  noteOf,
}: RawDataBodyProps<T>): React.ReactElement | null {
  const groups = candidates.flatMap((entries, index) =>
    entries === undefined ? [] : [{ index, entries }],
  );
  const initial = groups.find((group) => group.index === selected) ?? groups[0];
  const [chosen, setChosen] = useState(initial?.entries.at(-1)?.id);
  const holds = (entry: T): boolean => entry.id === chosen;
  const group = groups.find(({ entries }) => entries.some(holds)) ?? initial;
  const shown = group?.entries.find(holds) ?? group?.entries.at(-1);
  if (group === undefined || shown === undefined) return null;

  const position = group.entries.indexOf(shown);
  const note = noteOf?.(shown) ?? null;
  const onCandidateChange = (index: number): void =>
    setChosen(groups.find((item) => item.index === index)?.entries.at(-1)?.id);
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-2 px-2 pt-2">
        <CandidateSelect groups={groups} index={group.index} onChange={onCandidateChange} />
        {group.entries.length > 1 ? (
          <StepSwitch
            unit="round"
            index={position}
            count={group.entries.length}
            onStep={(delta) => setChosen(group.entries[position + delta]?.id)}
          />
        ) : null}
        <span className="text-muted-foreground text-xs tabular-nums">
          {new Date(shown.at).toLocaleTimeString()}
        </span>
        {note === null ? null : <span className="text-muted-foreground text-xs">{note}</span>}
        <CopyButton className="ml-auto" text={textOf(shown)} label={copyLabel} iconOnly />
      </div>
      <pre
        key={shown.id}
        className="bg-muted/50 m-2 min-h-0 flex-1 overflow-auto rounded-md p-2 font-mono text-3xs
          whitespace-pre-wrap"
      >
        {shownTextOf(shown)}
      </pre>
    </div>
  );
}

function CandidateSelect({
  groups,
  index: chosen,
  onChange,
}: {
  readonly groups: readonly RawDataGroup<RawDataEntry>[];
  readonly index: number;
  readonly onChange: (index: number) => void;
}): React.ReactElement | null {
  if (groups.length < 2) return null;
  return (
    <select
      className={CHOICE_CLASS}
      value={chosen}
      aria-label={t('llm.rawData.choose')}
      onChange={(event) => onChange(Number(event.target.value))}
    >
      {groups.map(({ index }) => (
        <option key={index} value={index}>
          {t('llm.rawData.candidate', { index: index + 1 })}
        </option>
      ))}
    </select>
  );
}
