import { cva } from 'class-variance-authority';

export const chatRow = cva(
  'flex w-full min-w-0 items-center gap-1.5 rounded px-2 py-1 text-left text-sm',
  {
    variants: {
      active: { true: 'bg-background font-medium', false: 'hover:bg-background/60' },
      depth: { 0: '', 1: 'pl-6', 2: 'pl-10' },
      tone: { plain: '', caution: 'text-caution' },
    },
    defaultVariants: { depth: 0, tone: 'plain' },
  },
);
