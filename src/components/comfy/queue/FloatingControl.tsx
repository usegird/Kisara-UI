/* eslint-disable react-hooks/refs --
 * useDraggable の戻り値（setNodeRef などを含む）がまるごと ref とみなされる誤検知。
 * 描画中に .current を読んではいない（AppInputPanel・NodeCard と同じ）。
 */
import {
  KeyboardSensor,
  PointerSensor,
  useDraggable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type Modifier,
} from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';
import { useEffect, useRef, useSyncExternalStore } from 'react';

import { ControlPanel } from '@/components/comfy/queue/ControlPanel';
import { dragAccessibility, draggableAttributes } from '@/components/ui/drag-announcements';
import { DragContext } from '@/components/ui/drag-context';
import { ABOVE_DIALOG_WINDOWS_LAYER } from '@/hooks/ui/use-dialog-window';
import { t } from '@/i18n';
import { floatingInside, type FloatingPosition } from '@/lib/floating-position';
import { subscribeWindowResize } from '@/lib/window-resize';
import { useSettingsStore } from '@/store/use-settings-store';
import { useSidePanelStore } from '@/store/use-side-panel-store';

const PANEL_WIDTH = 216;
const DRAG_ID = 'control-panel';
const PANEL_MARK = 'data-floating-control';
const POINTER_OPTIONS = { activationConstraint: { distance: 4 } };

const keepInside: Modifier = ({ transform, containerNodeRect, draggingNodeRect }) => {
  if (containerNodeRect === null || draggingNodeRect === null) return transform;

  const minX = containerNodeRect.left - draggingNodeRect.left;
  const maxX = containerNodeRect.right - draggingNodeRect.right;
  const minY = containerNodeRect.top - draggingNodeRect.top;
  const maxY = containerNodeRect.bottom - draggingNodeRect.bottom;

  return {
    ...transform,
    x: Math.min(maxX, Math.max(minX, transform.x)),
    y: Math.min(maxY, Math.max(minY, transform.y)),
  };
};

function DraggablePanel({
  connected,
  position,
}: {
  readonly connected: boolean;
  readonly position: FloatingPosition;
}): React.ReactElement {
  const drag = useDraggable({
    id: DRAG_ID,
    data: { label: t('run.control.panel') },
    attributes: draggableAttributes(),
  });

  const handle = (
    <button
      type="button"
      ref={drag.setActivatorNodeRef}
      className="text-muted-foreground hover:bg-muted -ml-0.5 shrink-0 cursor-grab touch-none
        rounded p-0.5 active:cursor-grabbing"
      aria-label={t('run.control.move')}
      title={t('run.control.moveHint')}
      {...drag.attributes}
      {...drag.listeners}
    >
      <GripVertical className="size-3.5" aria-hidden />
    </button>
  );

  return (
    <div
      ref={drag.setNodeRef}
      {...{ [PANEL_MARK]: '' }}
      className="pointer-events-auto absolute w-max"
      style={{
        left: `clamp(0px, ${String(position.left)}px, calc(100% - ${String(PANEL_WIDTH)}px))`,
        bottom: `clamp(0px, ${String(position.bottom)}px, calc(100% - 2.75rem))`,
        transform: CSS.Translate.toString(drag.transform),
      }}
    >
      <ControlPanel connected={connected} handle={handle} />
    </div>
  );
}

export interface FloatingControlProps {
  readonly connected: boolean;
}

const UNDER_CHAT_PANE_LAYER = 20;

export function FloatingControl({ connected }: FloatingControlProps): React.ReactElement {
  const saved = useSettingsStore((state) => state.controlPosition);
  const appWidth = useSettingsStore((state) => state.columnWidths.app);
  const moveControl = useSettingsStore((state) => state.moveControl);
  const underPane = useSidePanelStore((state) => state.chatOpen || state.chatSlide !== null);
  const layer = useRef<HTMLDivElement>(null);
  const viewport = useSyncExternalStore(subscribeWindowResize, viewportKey, () => '');

  const position = saved ?? { left: Math.max(0, appWidth - PANEL_WIDTH), bottom: 0 };

  useEffect(() => {
    if (saved === null) return;
    const inside = insideOf(layer.current, saved);
    if (inside !== saved) {
      moveControl(saved, inside.left - saved.left, saved.bottom - inside.bottom);
    }
  }, [saved, viewport, moveControl]);

  const sensors = useSensors(useSensor(PointerSensor, POINTER_OPTIONS), useSensor(KeyboardSensor));

  const onDragEnd = (event: DragEndEvent): void => {
    moveControl(insideOf(layer.current, position), event.delta.x, event.delta.y);
  };

  return (
    <div
      ref={layer}
      className="pointer-events-none absolute inset-0"
      style={{ zIndex: underPane ? UNDER_CHAT_PANE_LAYER : ABOVE_DIALOG_WINDOWS_LAYER }}
    >
      <DragContext
        sensors={sensors}
        modifiers={[keepInside]}
        accessibility={dragAccessibility()}
        onDragEnd={onDragEnd}
      >
        <DraggablePanel connected={connected} position={position} />
      </DragContext>
    </div>
  );
}

const viewportKey = (): string =>
  `${String(globalThis.innerWidth)}x${String(globalThis.innerHeight)}`;

function insideOf(layer: HTMLDivElement | null, position: FloatingPosition): FloatingPosition {
  const panel = layer?.querySelector(`[${PANEL_MARK}]`);
  if (!layer || !(panel instanceof HTMLElement)) return position;
  if (layer.clientWidth === 0 || layer.clientHeight === 0) return position;
  return floatingInside(
    position,
    { width: panel.offsetWidth, height: panel.offsetHeight },
    { width: layer.clientWidth, height: layer.clientHeight },
  );
}
