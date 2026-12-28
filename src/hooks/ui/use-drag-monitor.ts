import { useDndMonitor, type DndMonitorListener, type DragCancelEvent } from '@dnd-kit/core';
import { createContext, use, useEffect, useEffectEvent } from 'react';

type LostListener = (event: DragCancelEvent) => void;

export interface LostDrags {
  readonly subscribe: (listener: LostListener) => () => void;
  readonly notify: (event: DragCancelEvent) => void;
}

export const LostDragsContext = createContext<LostDrags | null>(null);

export function createLostDrags(): LostDrags {
  const listeners = new Set<LostListener>();
  return {
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    notify: (event) => {
      for (const listener of listeners) listener(event);
    },
  };
}

export function useDragMonitor(listener: DndMonitorListener): void {
  useDndMonitor(listener);
  const lostDrags = use(LostDragsContext);
  const onLost = useEffectEvent((event: DragCancelEvent) => listener.onDragCancel?.(event));
  useEffect(() => lostDrags?.subscribe((event) => onLost(event)), [lostDrags]);
}
