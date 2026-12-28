export const TOUR_RUN = 'run';

export const TOUR_QUEUE_THUMBNAIL = 'queue-thumbnail';

export const TOUR_QUEUE_TASK = 'queue-task';

export const TOUR_TASK_DETAIL = 'task-detail';

export const TOUR_DETAIL_VIEWER_OPEN = 'detail-viewer-open';

export const TOUR_VIEWER_HANDOFF = 'viewer-handoff';

export const TOUR_VIEWER = 'viewer';

export const TOUR_PICKER_OPEN = 'picker-open';

export const TOUR_PICKER = 'picker';

export const TOUR_VIEWER_COLS = 'viewer-cols';

export const TOUR_VIEWER_COLS_UP = 'viewer-cols-up';

export const TOUR_PICKER_CARDS = 'picker-cards';

export const TOUR_PICKER_DECIDE = 'picker-decide';

export function tourStartCard(name: string): string {
  return `start:${name}`;
}

export function tourTab(tabId: string): string {
  return `tab:${tabId}`;
}

export function tourNode(nodeId: number): string {
  return `node:${String(nodeId)}`;
}

export function tourWidget(nodeId: number, widgetName: string): string {
  return `widget:${String(nodeId)}:${widgetName}`;
}

export function tourHandoffItem(tabId: string, nodeId: number, widgetName: string): string {
  return `handoff:${tabId}:${String(nodeId)}:${widgetName}`;
}

export function tourAppInput(nodeId: number, widgetName: string): string {
  return `app-input:${String(nodeId)}:${widgetName}`;
}

export function tourTabAdd(kind: string): string {
  return `tab-add-${kind}`;
}
