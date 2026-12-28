import { useId, useState } from 'react';

import { parseKeyList } from '@/chat/dictionary';
import type { LoreEntry, LoreLogic } from '@/chat/lore';
import {
  ALWAYS,
  formatTriggers,
  lineKeys,
} from '@/components/llm/dictionary/dictionary-entry-fields';
import { ENTRY_LEAD, ENTRY_REST } from '@/components/llm/dictionary/dictionary-entry-grid';
import { EntrySettingLine } from '@/components/llm/dictionary/EntrySettings';
import { FIELD_XS } from '@/components/ui/field';
import { t, type MessageKey } from '@/i18n';
import { entryKeyOf } from '@/lib/text-entry';

const OPEN_LABEL = `text-muted-foreground ${ENTRY_LEAD} self-start justify-self-end pt-1`;

const CONDITION_LINE =
  `${ENTRY_REST} grid gap-x-1.5 gap-y-1 grid-cols-[minmax(0,1fr)_5.5rem_minmax(0,1fr)] ` +
  'max-sm:grid-cols-[5.5rem_minmax(0,1fr)]';

const LOGICS: readonly LoreLogic[] = ['or', 'and', 'nor', 'nand'];

const LOGIC_LABEL: Readonly<Record<LoreLogic, MessageKey>> = {
  or: 'llm.dictionary.logic.or',
  and: 'llm.dictionary.logic.and',
  nor: 'llm.dictionary.logic.nor',
  nand: 'llm.dictionary.logic.nand',
};

const LOGIC_HINT: Readonly<Record<LoreLogic, MessageKey>> = {
  or: 'llm.dictionary.conditionHint.or',
  and: 'llm.dictionary.conditionHint.and',
  nor: 'llm.dictionary.conditionHint.nor',
  nand: 'llm.dictionary.conditionHint.nand',
};

export function EntryOpenFields({
  entry,
  compact,
  onChange,
}: {
  readonly entry: LoreEntry;
  readonly compact: boolean;
  readonly onChange: (entry: LoreEntry) => void;
}): React.ReactElement {
  const triggerId = useId();
  const contentId = useId();
  const [trigger, setTrigger] = useState(formatTriggers(entry));
  const [condition, setCondition] = useState(entry.secondaryKeys.join(', '));
  const [content, setContent] = useState(entry.content);
  const commitTrigger = (): void => {
    const words = parseKeyList(trigger);
    const keys = words.filter((word) => word !== ALWAYS);
    const constant = words.includes(ALWAYS);
    if (keys.join('\n') !== entry.keys.join('\n') || constant !== entry.constant) {
      onChange({ ...entry, keys, constant });
    }
  };
  const commitCondition = (): void => {
    const next = parseKeyList(condition);
    if (next.join('\n') !== entry.secondaryKeys.join('\n')) {
      onChange({ ...entry, secondaryKeys: next });
    }
  };
  return (
    <>
      {compact ? <EntrySettingLine entry={entry} onChange={onChange} /> : null}
      <label htmlFor={triggerId} className={OPEN_LABEL}>
        {t('llm.dictionary.conditionLine')}
      </label>
      <div className={CONDITION_LINE}>
        <input
          id={triggerId}
          className={`${FIELD_XS} min-w-0 max-sm:col-span-2`}
          value={trigger}
          placeholder={t('llm.dictionary.triggerHint')}
          aria-label={t('llm.dictionary.trigger')}
          onChange={(event) => setTrigger(event.target.value)}
          onBlur={commitTrigger}
          onKeyDown={lineKeys(commitTrigger, () => setTrigger(formatTriggers(entry)))}
        />
        <select
          className={`${FIELD_XS} min-w-0`}
          value={entry.logic}
          aria-label={t('llm.dictionary.logicLabel')}
          onChange={(event) => {
            const logic = LOGICS.find((item) => item === event.target.value);
            if (logic !== undefined) onChange({ ...entry, logic });
          }}
        >
          {LOGICS.map((logic) => (
            <option key={logic} value={logic}>
              {t(LOGIC_LABEL[logic])}
            </option>
          ))}
        </select>
        <input
          className={`${FIELD_XS} min-w-0`}
          value={condition}
          placeholder={t(LOGIC_HINT[entry.logic])}
          aria-label={t('llm.dictionary.condition')}
          onChange={(event) => setCondition(event.target.value)}
          onBlur={commitCondition}
          onKeyDown={lineKeys(commitCondition, () => setCondition(entry.secondaryKeys.join(', ')))}
        />
      </div>
      <label htmlFor={contentId} className={OPEN_LABEL}>
        {t('llm.dictionary.content')}
      </label>
      <textarea
        id={contentId}
        className={`${FIELD_XS} ${ENTRY_REST} min-w-0`}
        rows={4}
        value={content}
        onChange={(event) => setContent(event.target.value)}
        onBlur={() => {
          if (content !== entry.content) onChange({ ...entry, content });
        }}
        onKeyDown={(event) => {
          if (entryKeyOf(event) === 'cancel') {
            event.stopPropagation();
            setContent(entry.content);
          }
        }}
      />
    </>
  );
}
