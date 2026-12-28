import { cva } from 'class-variance-authority';
import { Copy, CornerDownLeft, MessagesSquare, type LucideIcon } from 'lucide-react';

import type { ChoiceIcon } from '@/chat/choices';

const choiceButton = cva(
  'hover:bg-muted flex items-center gap-2 text-left text-xs disabled:opacity-50',
  {
    variants: {
      look: {
        row: 'w-full rounded-sm px-2 py-1',
        card: 'bg-background max-w-full rounded-md border px-2.5 py-1.5 shadow-sm',
      },
      copyable: { true: 'pr-7', false: '' },
    },
  },
);

const COPY_BUTTON =
  'text-muted-foreground hover:text-foreground hover:bg-muted absolute top-1/2 right-1 inline-flex' +
  ' size-5 -translate-y-1/2 items-center justify-center rounded opacity-0' +
  ' group-focus-within/choice:opacity-100 group-hover/choice:opacity-100 focus-visible:opacity-100' +
  ' pointer-coarse:opacity-75';

const ICON: Readonly<Record<ChoiceIcon, LucideIcon>> = {
  consult: MessagesSquare,
  reply: CornerDownLeft,
};

export function ChoiceCard({
  look = 'row',
  label,
  icon,
  description,
  disabled = false,
  onClick,
  onCopy,
  copyLabel,
}: {
  readonly look?: 'row' | 'card';
  readonly label: string;
  readonly icon: ChoiceIcon;
  readonly description?: string | undefined;
  readonly disabled?: boolean;
  readonly onClick: () => void;
  readonly onCopy?: (() => void) | undefined;
  readonly copyLabel?: string | undefined;
}): React.ReactElement {
  const Icon = ICON[icon];
  const button = (
    <button
      type="button"
      className={choiceButton({ look, copyable: onCopy !== undefined })}
      disabled={disabled}
      title={description ?? label}
      data-choice-icon={icon}
      onClick={onClick}
    >
      <Icon className="text-muted-foreground size-3.5 shrink-0" aria-hidden />
      <span className="min-w-0 flex-1 truncate">{label}</span>
    </button>
  );
  if (onCopy === undefined) return button;
  return (
    <div className="group/choice relative min-w-0">
      {button}
      <button
        type="button"
        className={COPY_BUTTON}
        aria-label={copyLabel}
        title={copyLabel}
        disabled={disabled}
        onClick={onCopy}
      >
        <Copy className="size-3.5" aria-hidden />
      </button>
    </div>
  );
}
