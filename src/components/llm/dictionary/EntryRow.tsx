import { useSortable } from '@dnd-kit/sortable';
import { cva } from 'class-variance-authority';
import { GripVertical, Play, Trash2 } from 'lucide-react';
import { useState } from 'react';

import type { LoreEntry } from '@/chat/lore';
import { entryName, lineKeys } from '@/components/llm/dictionary/dictionary-entry-fields';
import { ENTRY_GRID } from '@/components/llm/dictionary/dictionary-entry-grid';
import { EntryOpenFields } from '@/components/llm/dictionary/EntryOpenFields';
import { EntrySettingCells } from '@/components/llm/dictionary/EntrySettings';
import { sortableAttributes } from '@/components/ui/drag-announcements';
import { FIELD_XS } from '@/components/ui/field';
import { sortableStyle } from '@/components/ui/sortable-style';
import { t } from '@/i18n';

const GRID = ENTRY_GRID;

const ICON_CELL = `text-muted-foreground hover:text-foreground rounded-sm max-sm:flex max-sm:h-6
  max-sm:items-center max-sm:justify-center`;

const lineField = cva(`${FIELD_XS} min-w-0`, {
  variants: { enabled: { true: '', false: 'text-muted-foreground' } },
});

const entryRow = cva(`${GRID} group/entry hover:bg-muted/50 rounded-md px-1 py-0.5`, {
  variants: { dragging: { true: 'opacity-30', false: '' } },
});

const triangle = cva('size-2.5 fill-current transition-transform', {
  variants: { open: { true: 'rotate-90', false: '' } },
});

export interface EntryRowProps {
  readonly id: string;
  readonly entry: LoreEntry;
  readonly open: boolean;
  readonly sortable: boolean;
  readonly compact: boolean;
  readonly onToggle: () => void;
  readonly onChange: (entry: LoreEntry) => void;
  readonly onRemove: () => void;
}

export function EntryRow({
  id,
  entry,
  open,
  sortable,
  compact,
  onToggle,
  onChange,
  onRemove,
}: EntryRowProps): React.ReactElement {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
    attributes: sortableAttributes(),
    disabled: !sortable,
  });
  const [title, setTitle] = useState(entry.comment);

  const commitTitle = (): void => {
    if (title !== entry.comment) onChange({ ...entry, comment: title });
  };

  return (
    <li
      ref={setNodeRef}
      style={sortableStyle(transform, transition)}
      className={entryRow({ dragging: isDragging })}
    >
      {sortable ? (
        <button
          type="button"
          className={`${ICON_CELL} cursor-grab touch-none`}
          aria-label={t('llm.dictionary.reorder', { name: entryName(entry) })}
          {...attributes}
          {...listeners}
        >
          <GripVertical className="size-3.5" aria-hidden />
        </button>
      ) : (
        <span />
      )}
      <input
        type="checkbox"
        className="max-sm:justify-self-center"
        checked={entry.enabled}
        aria-label={t('llm.dictionary.enabled')}
        onChange={(event) => onChange({ ...entry, enabled: event.target.checked })}
      />
      <button
        type="button"
        className={ICON_CELL}
        aria-label={t('llm.dictionary.details')}
        aria-expanded={open}
        onClick={onToggle}
      >
        <Play className={triangle({ open })} aria-hidden />
      </button>
      <input
        className={lineField({ enabled: entry.enabled })}
        value={title}
        placeholder={t('llm.dictionary.titleHint')}
        aria-label={t('llm.dictionary.title')}
        onChange={(event) => setTitle(event.target.value)}
        onBlur={commitTitle}
        onKeyDown={lineKeys(commitTitle, () => setTitle(entry.comment))}
      />
      {compact ? null : <EntrySettingCells entry={entry} onChange={onChange} />}
      <button
        type="button"
        className={`${ICON_CELL} opacity-0 group-focus-within/entry:opacity-100
          group-hover/entry:opacity-100 focus:opacity-100 pointer-coarse:opacity-100`}
        aria-label={t('llm.dictionary.removeEntry')}
        title={t('llm.dictionary.removeEntry')}
        onClick={onRemove}
      >
        <Trash2 className="size-3.5" aria-hidden />
      </button>
      {open ? <EntryOpenFields entry={entry} compact={compact} onChange={onChange} /> : null}
    </li>
  );
}
