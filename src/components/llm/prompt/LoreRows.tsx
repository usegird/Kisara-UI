import type { LoreEntry } from '@/chat/lore';
import type { LoreReason } from '@/chat/lore-match';
import { entryTitle } from '@/chat/outline';
import type { AdditionalInfoRow } from '@/components/llm/prompt/additional-info-rows';
import { t } from '@/i18n';

const ALWAYS_SENT = 100;

function reasonTexts(reason: LoreReason): readonly string[] {
  switch (reason.kind) {
    case 'constant':
      return [t('llm.prompt.lore.reason.constant')];
    case 'semantic':
      return [t('llm.prompt.lore.reason.semantic')];
    case 'keys':
      return reason.keys;
  }
}

function withChance(entry: LoreEntry, value: string): string {
  if (entry.probability >= ALWAYS_SENT) return value;
  return t('llm.prompt.lore.reason.chance', { percent: entry.probability, value });
}

function entryTip({
  dictionary,
  entry,
  reason,
  role,
}: Extract<AdditionalInfoRow, { kind: 'entry' }>): string {
  const lines = [
    t('llm.prompt.lore.tip.dictionary', { value: dictionary }),
    t('llm.prompt.lore.tip.reason', {
      value: withChance(entry, reasonTexts(reason).join(', ')),
    }),
  ];
  if (entry.keys.length > 0) {
    lines.push(t('llm.prompt.lore.tip.trigger', { value: entry.keys.join(', ') }));
  }
  if (entry.secondaryKeys.length > 0) {
    const logic = t(`llm.dictionary.logic.${entry.logic}`);
    const value = entry.secondaryKeys.join(', ');
    lines.push(t('llm.prompt.lore.tip.condition', { logic, value }));
  }
  lines.push(
    t('llm.prompt.lore.tip.role', { value: role }),
    t('llm.prompt.lore.tip.content', { value: entry.content }),
  );
  return lines.join('\n');
}

export function LoreRow({
  row,
  trailing,
}: {
  readonly row: AdditionalInfoRow;
  readonly trailing?: React.ReactNode;
}): React.ReactElement {
  if (row.kind === 'history') {
    return (
      <li className="bg-muted/50 flex items-start justify-between gap-2 rounded-md px-2 py-0.5 tabular-nums">
        <span>{t('llm.prompt.source.messages', { count: row.count })}</span>
        {trailing}
      </li>
    );
  }
  if (row.kind === 'message') {
    return (
      <li className="bg-muted/50 rounded-md px-2 py-0.5">{t('llm.prompt.items.currentInput')}</li>
    );
  }
  if (row.kind === 'overBudget') {
    return (
      <li className="text-muted-foreground px-2 py-0.5" title={row.names.join('\n')}>
        {t('llm.prompt.lore.overBudget', { count: row.names.length })}
      </li>
    );
  }
  return (
    <li
      className="bg-muted/50 flex min-w-0 items-baseline rounded-md py-0.5 pr-5 pl-2"
      title={entryTip(row)}
    >
      <span className="max-w-max min-w-0 shrink grow-10000 basis-[30%] truncate font-medium">
        {row.dictionary}
      </span>
      <span className="shrink-0 font-medium">:</span>
      <span className="max-w-max min-w-0 shrink grow-100 basis-1/4 truncate">
        {entryTitle(row.entry)}
      </span>
      <span className="text-muted-foreground max-w-max min-w-0 shrink grow basis-2/5 truncate">
        ({withChance(row.entry, reasonTexts(row.reason)[0] ?? '')})
      </span>
      <span className="text-muted-foreground ml-auto shrink-0 pl-2 tabular-nums">{row.tokens}</span>
    </li>
  );
}

export function LoreList({
  lore,
}: {
  readonly lore: readonly AdditionalInfoRow[];
}): React.ReactElement {
  if (!lore.some((row) => row.kind === 'entry')) {
    return (
      <ul className="flex flex-col gap-0.5">
        {lore.map((row) => (
          <LoreRow key={row.key} row={row} />
        ))}
        <li className="text-muted-foreground px-2">{t('llm.prompt.lore.none')}</li>
      </ul>
    );
  }
  return (
    <ul className="flex max-h-64 flex-col gap-0.5 overflow-auto">
      {lore.map((row) => (
        <LoreRow key={row.key} row={row} />
      ))}
    </ul>
  );
}
