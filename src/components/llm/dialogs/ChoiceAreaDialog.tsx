import { useDraggable, useDroppable } from '@dnd-kit/core';
import { Move } from 'lucide-react';

import { CHOICE_HEADER } from '@/components/llm/choice/choice-style';
import {
  DIALOG_ATTRIBUTE,
  slotIdOf,
  type DialogItem,
} from '@/components/llm/workspace/chat-dialog-drag';
import { DIALOG_ICON_CLASS, DialogCloseButton, DialogHeader } from '@/components/ui/dialog-header';
import { DialogWindow } from '@/components/ui/dialog-window';
import { draggableAttributes } from '@/components/ui/drag-announcements';

interface ChoiceAreaDialogProps {
  readonly windowId: string;
  readonly label: string;
  readonly host: HTMLElement;
  readonly item: DialogItem;
  readonly dragId: string;
  readonly moveLabel: string;
  readonly heading: string;
  readonly actions?: React.ReactNode;
  readonly closeLabel: string;
  readonly onClose: () => void;
  readonly children: React.ReactNode;
}

export function ChoiceAreaDialog({
  windowId,
  label,
  host,
  item,
  dragId,
  moveLabel,
  heading,
  actions,
  closeLabel,
  onClose,
  children,
}: ChoiceAreaDialogProps): React.ReactElement {
  const { setNodeRef, setActivatorNodeRef, attributes, listeners } = useDraggable({
    id: dragId,
    data: { label: moveLabel },
    attributes: draggableAttributes(),
  });
  const { setNodeRef: setDropRef } = useDroppable({ id: slotIdOf(item) });
  const attachFrame = (element: HTMLDivElement | null): void => {
    setNodeRef(element);
    setDropRef(element);
  };
  return (
    <DialogWindow
      id={windowId}
      label={label}
      defaultMode="embedded"
      floatable={false}
      ownHost={host}
      clear
      onClose={onClose}
    >
      <div
        ref={attachFrame}
        className="flex min-h-0 flex-1 flex-col"
        {...{ [DIALOG_ATTRIBUTE]: item }}
      >
        <DialogHeader
          className={CHOICE_HEADER}
          heading={<h2 className="min-w-0 truncate text-xs font-medium">{heading}</h2>}
          actions={
            <>
              {actions}
              <button
                ref={setActivatorNodeRef}
                type="button"
                className={`${DIALOG_ICON_CLASS} cursor-grab`}
                aria-label={moveLabel}
                title={moveLabel}
                {...attributes}
                {...listeners}
              >
                <Move className="size-4" aria-hidden />
              </button>
            </>
          }
          close={<DialogCloseButton onClose={onClose} label={closeLabel} />}
        />
        {children}
      </div>
    </DialogWindow>
  );
}
