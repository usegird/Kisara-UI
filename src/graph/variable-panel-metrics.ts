export const VARIABLE_PANEL_METRICS = {
  BOX_HEIGHT: 22,
  BOX_GAP: 2,
  LABEL_HEIGHT: 15,
  GROUP_PADDING: 3,
  GROUP_GAP: 6,
  FRAME_TAB_HEIGHT: 16,
  FRAME_PADDING: 6,
  FRAME_SIDE_PADDING: 4,
  LEFT_GUTTER: 18,
  COLUMN_TOP_PADDING: 0,
} as const;

export function groupHeight(count: number): number {
  const m = VARIABLE_PANEL_METRICS;
  return m.LABEL_HEIGHT + count * m.BOX_HEIGHT + (count - 1) * m.BOX_GAP + m.GROUP_PADDING * 2;
}
