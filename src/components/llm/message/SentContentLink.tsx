import { shortenDataUrl } from '@/components/llm/message/data-url-text';
import { DialogFrame } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

export interface SentContentLinkProps {
  readonly label: string;
  readonly title: string;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly children: React.ReactNode;
}

export function SentContentLink({
  label,
  title,
  open,
  onOpenChange,
  children,
}: SentContentLinkProps): React.ReactElement {
  return (
    <>
      <button
        type="button"
        className="text-muted-foreground hover:text-foreground underline underline-offset-2"
        onClick={() => onOpenChange(true)}
      >
        {label}
      </button>
      <DialogFrame
        id="llm-sent-preview"
        size="lg"
        movable
        modal={false}
        embeddable={false}
        open={open}
        onOpenChange={onOpenChange}
        title={title}
      >
        {children}
      </DialogFrame>
    </>
  );
}

export function SentJson({
  value,
  className,
}: {
  readonly value: unknown;
  readonly className: string;
}): React.ReactElement {
  return (
    <pre
      className={cn(
        'bg-muted/50 m-2 overflow-auto rounded-md p-2 font-mono text-3xs whitespace-pre-wrap',
        className,
      )}
    >
      {value === null ? '' : JSON.stringify(value, shortenDataUrl, 2)}
    </pre>
  );
}
