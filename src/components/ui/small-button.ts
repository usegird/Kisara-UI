import { cva } from 'class-variance-authority';

export const smallButton = cva(
  'hover:bg-muted inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs',
  {
    variants: { fade: { true: 'disabled:opacity-40', false: '' } },
    defaultVariants: { fade: false },
  },
);

export const decisionButton = cva(
  `inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium
    disabled:opacity-40`,
  {
    variants: {
      tone: {
        accept: 'bg-toast-success hover:bg-toast-success/90 border-transparent text-white',
        discard: 'border-destructive/50 text-destructive hover:bg-destructive/10',
      },
    },
  },
);

export const SMALL_ICON_BUTTON = 'hover:bg-muted rounded p-0.5 disabled:opacity-40';
