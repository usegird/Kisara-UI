import type { NodeRow as NodeRowData } from '@/graph/rows';

export function uploadClassOf(target: NodeRowData['target']): string | null {
  if (target === null) return null;
  return target.kind === 'node' ? target.classType : target.innerClassType;
}

export function isImageUploadRow(row: NodeRowData): boolean {
  return row.kind === 'widget' && row.imageUpload;
}

export function hasInputImagePreview(row: NodeRowData): boolean {
  return (
    row.kind === 'widget' &&
    row.imageUpload &&
    !row.appInput &&
    typeof row.value === 'string' &&
    row.value.length > 0
  );
}
