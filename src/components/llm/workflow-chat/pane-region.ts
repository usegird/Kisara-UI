import type { AnchorRect, Rects } from '@/hooks/ui/use-anchor-registry';
import { clamp } from '@/lib/clamp';
import type { ColumnWidths } from '@/store/settings-fields/column-widths';

export const MIN_PANE_WIDTH = 320;
export const MIN_PANE_HEIGHT = 240;
const KEPT_ABOVE = 120;

type PaneWidths = Pick<ColumnWidths, 'cards' | 'variables' | 'queue'> & {
  readonly chatPane: number;
};

export function paneWidthOf(rects: Rects, widths: PaneWidths, narrow: boolean): number {
  const frame = shownRect(rects.get('shell'));
  const body = shownRect(rects.get('comfyBody'));
  if (frame === undefined || body === undefined) return 0;
  if (narrow) return Math.round(frame.right);
  const covered = Math.max(frame.right - body.right, widths.queue);
  const wanted = widths.chatPane > 0 ? widths.chatPane : covered + widths.variables;
  const start = shownRect(rects.get('comfyHost'))?.left ?? body.left;
  const room = frame.right - start - widths.cards;
  return Math.round(clamp(wanted, MIN_PANE_WIDTH, Math.max(MIN_PANE_WIDTH, room)));
}

export function paneHeightOf(rects: Rects, height: number): number {
  const frame = shownRect(rects.get('shell'));
  if (frame === undefined) return 0;
  const wanted = height > 0 ? height : frame.bottom / 2;
  const room = Math.max(MIN_PANE_HEIGHT, frame.bottom - KEPT_ABOVE);
  return Math.round(clamp(wanted, MIN_PANE_HEIGHT, room));
}

export const PANE_HEADER_HEIGHT = 37;
const HEADER_BUTTON = 28;
const HEADER_GAP = 4;
const HEADER_KEPT = 160;

export interface HeaderInset {
  readonly top: number;
  readonly right: number;
}

export function headerInsetOf(rects: Rects, dock: 'right' | 'bottom'): HeaderInset {
  const icon = shownRect(rects.get('tabsToggle')) ?? shownRect(rects.get('railToggle'));
  const pane = shownRect(rects.get('chatPane'));
  if (dock === 'bottom' || icon === undefined || pane === undefined) {
    return { top: HEADER_GAP, right: HEADER_GAP };
  }
  const right = pane.right - icon.right;
  const fits = right >= 0 && right <= pane.right - pane.left - HEADER_BUTTON - HEADER_KEPT;
  return {
    top: icon.top + HEADER_BUTTON < PANE_HEADER_HEIGHT ? icon.top : HEADER_GAP,
    right: fits ? right : HEADER_GAP,
  };
}

function shownRect(rect: AnchorRect | undefined): AnchorRect | undefined {
  return rect !== undefined && rect.right > rect.left && rect.bottom > rect.top ? rect : undefined;
}
