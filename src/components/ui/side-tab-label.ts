import { cva } from 'class-variance-authority';

export const sideTabLabel = cva(
  `inline-flex shrink-0 items-center gap-1 rounded-md px-2.5 py-1 text-sm whitespace-nowrap
    [&:lang(en)]:px-1.5 [&:lang(en)]:tracking-tight`,
  {
    variants: {
      active: {
        true: 'bg-foreground/10 text-foreground font-medium',
        false: 'text-muted-foreground hover:text-foreground hover:bg-muted/60',
      },
      alert: {
        error: `text-destructive after:bg-destructive relative font-semibold after:absolute
          after:inset-x-1.5 after:bottom-0 after:h-[3px] after:rounded-full`,
        warning: `text-foreground after:bg-warning relative font-semibold after:absolute
          after:inset-x-1.5 after:bottom-0 after:h-[3px] after:rounded-full`,
        none: '',
      },
    },
  },
);
