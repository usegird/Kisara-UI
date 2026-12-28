import {
  DndContext,
  type DndContextProps,
  type DragCancelEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { useEffect, useRef, useState } from 'react';

import { watchDragRelease } from '@/components/ui/drag-release';
import { createLostDrags, LostDragsContext } from '@/hooks/ui/use-drag-monitor';

export function DragContext(props: DndContextProps): React.ReactElement {
  const [lostDrags] = useState(createLostDrags);
  const stopWatch = useRef<(() => void) | null>(null);

  const settle = (): void => {
    stopWatch.current?.();
    stopWatch.current = null;
  };

  const start = (event: DragStartEvent): void => {
    settle();
    stopWatch.current = watchDragRelease(event.activatorEvent, () => {
      stopWatch.current = null;
      const cancel = cancelOf(event);
      props.onDragCancel?.(cancel);
      lostDrags.notify(cancel);
    });
    props.onDragStart?.(event);
  };

  useEffect(() => () => stopWatch.current?.(), []);

  return (
    <LostDragsContext value={lostDrags}>
      <DndContext
        {...props}
        onDragStart={start}
        onDragEnd={(event) => {
          settle();
          props.onDragEnd?.(event);
        }}
        onDragCancel={(event) => {
          settle();
          props.onDragCancel?.(event);
        }}
      />
    </LostDragsContext>
  );
}

function cancelOf(event: DragStartEvent): DragCancelEvent {
  return { ...event, collisions: null, delta: { x: 0, y: 0 }, over: null };
}
