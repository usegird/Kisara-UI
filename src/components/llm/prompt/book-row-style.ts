import { cva } from 'class-variance-authority';

import { SMALL_ICON_BUTTON } from '@/components/ui/small-button';

export const dialogToggle = cva(SMALL_ICON_BUTTON, {
  variants: { pressed: { true: 'bg-muted text-foreground', false: '' } },
});
