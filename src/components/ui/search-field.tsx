import { Search, X } from 'lucide-react';
import { useRef } from 'react';

import { dialogControl } from '@/components/ui/dialog-control';
import { cn } from '@/lib/utils';

export const SEARCH_INPUT_CLASS =
  'placeholder:text-muted-foreground w-full min-w-0 bg-transparent text-sm outline-none';

export interface SearchBoxProps {
  readonly className?: string | undefined;
  readonly children: React.ReactNode;
}

export function SearchBox({ className, children }: SearchBoxProps): React.ReactElement {
  return (
    <label
      className={cn(
        dialogControl({ kind: 'field' }),
        'flex min-w-0 flex-1 items-center gap-1.5 py-1 has-focus-visible:outline-1',
        'has-focus-visible:outline-ring',
        className,
      )}
    >
      <Search className="text-muted-foreground size-3.5 shrink-0" aria-hidden />
      {children}
    </label>
  );
}

export interface SearchFieldProps {
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly label: string;
  readonly placeholder: string;
  readonly autoFocus?: boolean | undefined;
  readonly className?: string | undefined;
}

export function SearchField({
  value,
  onChange,
  label,
  placeholder,
  autoFocus = false,
  className,
}: SearchFieldProps): React.ReactElement {
  return (
    <SearchBox className={className}>
      <input
        autoFocus={autoFocus}
        type="search"
        value={value}
        aria-label={label}
        placeholder={placeholder}
        className={SEARCH_INPUT_CLASS}
        onChange={(event) => onChange(event.target.value)}
      />
    </SearchBox>
  );
}

export interface LineSearchFieldProps {
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly label: string;
  readonly onEscape?: (() => void) | undefined;
  readonly inputRef: React.Ref<HTMLInputElement>;
  readonly children: React.ReactNode;
}

export function LineSearchField({
  value,
  onChange,
  label,
  onEscape,
  inputRef,
  children,
}: LineSearchFieldProps): React.ReactElement {
  return (
    <label
      title={value === '' ? label : undefined}
      className="has-[input:focus-visible]:border-ring mx-1 mb-1 flex items-center border-b pt-px pr-1
        pb-0.5 pl-2"
    >
      <input
        ref={inputRef}
        type="search"
        value={value}
        aria-label={label}
        className={cn(SEARCH_INPUT_CLASS, '[&::-webkit-search-cancel-button]:hidden')}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && !event.nativeEvent.isComposing) onEscape?.();
        }}
      />
      {children}
    </label>
  );
}

const FIELD_BUTTON = `text-muted-foreground hover:text-foreground hover:bg-background flex size-6
  shrink-0 items-center justify-center rounded`;

export interface SubmitSearchFieldProps {
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly searched: boolean;
  readonly onSubmit: () => void;
  readonly onClear: () => void;
  readonly label: string;
  readonly startLabel: string;
  readonly clearLabel: string;
}

export function SubmitSearchField({
  value,
  onChange,
  searched,
  onSubmit,
  onClear,
  label,
  startLabel,
  clearLabel,
}: SubmitSearchFieldProps): React.ReactElement {
  const field = useRef<HTMLInputElement>(null);
  const onClearClick = (): void => {
    onClear();
    field.current?.focus();
  };

  return (
    <form
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <LineSearchField
        label={label}
        value={value}
        onChange={onChange}
        onEscape={onClear}
        inputRef={field}
      >
        {searched ? (
          <button
            key="clear"
            type="button"
            className={FIELD_BUTTON}
            aria-label={clearLabel}
            title={clearLabel}
            onClick={onClearClick}
          >
            <X className="size-3.5" aria-hidden />
          </button>
        ) : (
          <button
            key="start"
            type="submit"
            className={FIELD_BUTTON}
            aria-label={startLabel}
            title={startLabel}
          >
            <Search className="size-3.5" aria-hidden />
          </button>
        )}
      </LineSearchField>
    </form>
  );
}
