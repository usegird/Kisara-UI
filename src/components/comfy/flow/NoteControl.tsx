import { useRef, useState } from 'react';

import { MarkdownNoteView } from '@/components/comfy/flow/MarkdownNoteView';
import { widgetControl, type WidgetAppearance } from '@/components/comfy/flow/widget-style';
import type { Commit } from '@/components/comfy/flow/WidgetControl';
import type { NodeRow as NodeRowData } from '@/graph/rows';
import { INSERT_EXEMPT_MARK } from '@/lib/insert-at-caret';
import { formatEditValue } from '@/lib/text';

const HIDDEN_TEXT_CLASS = 'overflow-hidden text-transparent';

export interface NoteControlProps {
  readonly row: NodeRowData;
  readonly current: unknown;
  readonly draft: string;
  readonly onDraft: (draft: string) => void;
  readonly appearance: WidgetAppearance;
  readonly height: number | undefined;
  readonly onCommit: Commit;
}

export function NoteControl({
  row,
  current,
  draft,
  onDraft,
  appearance,
  height,
  onCommit,
}: NoteControlProps): React.ReactElement {
  const field = useRef<HTMLTextAreaElement>(null);
  const [editing, setEditing] = useState(false);
  const formatted = row.notation === 'markdown' && !editing && draft.trim() !== '';
  const className = widgetControl({ appearance, multiline: true });

  return (
    <div className="relative grid" {...{ [INSERT_EXEMPT_MARK]: '' }}>
      <textarea
        ref={field}
        className={widgetControl(
          { appearance, multiline: true },
          formatted ? HIDDEN_TEXT_CLASS : undefined,
        )}
        style={height === undefined ? undefined : { height }}
        rows={4}
        value={draft}
        aria-label={row.label}
        onChange={(event) => onDraft(event.target.value)}
        onFocus={() => setEditing(true)}
        onBlur={() => {
          setEditing(false);
          if (draft !== formatEditValue(current)) onCommit(row, draft);
        }}
      />
      {formatted ? (
        <MarkdownNoteView text={draft} fieldClassName={className} field={field} />
      ) : null}
    </div>
  );
}
