import type { RefObject } from 'react';

import { lazyPart } from '@/components/ui/lazy-part';
import { cn } from '@/lib/utils';

const MarkdownText = lazyPart(
  'flow.row.markdown',
  () => import('@/components/shared/MarkdownText').then((m) => m.MarkdownText),
  ({ text }) => <p className="whitespace-pre-wrap">{text}</p>,
);

const OVERLAY_CLASS = `absolute inset-0 cursor-text overflow-y-auto border-transparent
  bg-transparent font-sans break-words hover:border-transparent`;

const OWN_PRESS = 'a, button, summary';

export interface MarkdownNoteViewProps {
  readonly text: string;
  readonly fieldClassName: string;
  readonly field: RefObject<HTMLTextAreaElement | null>;
}

export function MarkdownNoteView({
  text,
  fieldClassName,
  field,
}: MarkdownNoteViewProps): React.ReactElement {
  const onClick = (event: React.MouseEvent): void => {
    if (event.target instanceof Element && event.target.closest(OWN_PRESS) !== null) return;
    if (window.getSelection()?.isCollapsed === false) return;
    field.current?.focus();
  };
  return (
    <div className={cn(fieldClassName, OVERLAY_CLASS)} onClick={onClick} data-note-view>
      <MarkdownText text={text} />
    </div>
  );
}
