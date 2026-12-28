import { APP_LINE_TYPE } from '@/components/comfy/flow/connector-app-lines';
import type { ConnectorKind } from '@/components/comfy/flow/connector-geometry';
import { slotColor } from '@/styles/slot-color';

const APP_LINE_COLOR = 'var(--color-muted-foreground)';

export function hasArrow(kind: ConnectorKind): boolean {
  return kind !== 'to-variable' && kind !== 'app';
}

export function strokeOf(type: string): string {
  return type === APP_LINE_TYPE ? APP_LINE_COLOR : slotColor(type);
}

export function markerId(type: string): string {
  return `kisara-arrow-${type.replace(/[^A-Za-z0-9]/g, '_')}`;
}
