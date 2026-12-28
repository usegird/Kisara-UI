import type { DialogBand } from '@/components/ui/dialog-band';
import type { Rects } from '@/hooks/ui/use-anchor-registry';

const LIST_PANE_LEFT = 'var(--spacing-column-gutter)';

export function taskPaneBandOf(rects: Rects): DialogBand | null {
  const side = rects.get('side');
  if (side === undefined || side.right <= side.left || side.bottom <= side.top) return null;
  return {
    top: side.top,
    height: side.bottom - side.top,
    left: LIST_PANE_LEFT,
    width: `calc(${String(side.right)}px - ${LIST_PANE_LEFT})`,
  };
}
