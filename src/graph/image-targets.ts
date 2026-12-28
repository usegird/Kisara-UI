import type { NodeRow, NodeView } from '@/graph/rows';

export interface ImageTargetTab {
  readonly id: string;
  readonly name: string;
  readonly appInputOnly: boolean;
}

export interface ImageTarget {
  readonly key: string;
  readonly tab: ImageTargetTab;
  readonly view: NodeView;
  readonly row: NodeRow;
}

export function imageTargetsOf(views: readonly NodeView[], tab: ImageTargetTab): ImageTarget[] {
  return views.flatMap((view) =>
    view.rows
      .filter((row) => isImageTarget(row) && (!tab.appInputOnly || row.appInput))
      .map((row) => ({
        key: `${tab.id}:${String(view.id)}:${row.widgetName}`,
        tab,
        view,
        row,
      })),
  );
}

function isImageTarget(row: NodeRow): boolean {
  return row.kind === 'widget' && row.imageUpload && row.source === null && row.target !== null;
}
