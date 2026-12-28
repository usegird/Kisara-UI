import { Popover } from '@base-ui/react/popover';

export const OUTLINE_GAP = 4;

const OUTLINE_COLLISION = { side: 'none', align: 'none', fallbackAxisSide: 'none' } as const;

export interface TourOutlineProps {
  readonly element: HTMLElement | null;
  readonly layerClass: string;
}

export function TourOutline({ element, layerClass }: TourOutlineProps): React.ReactElement {
  const ignore = (): void => undefined;
  return (
    <Popover.Root open={element !== null} onOpenChange={ignore} modal={false}>
      <Popover.Portal>
        <Popover.Positioner
          anchor={element}
          positionMethod="fixed"
          side="bottom"
          align="start"
          sideOffset={({ anchor }) => -(anchor.height + OUTLINE_GAP)}
          alignOffset={-OUTLINE_GAP}
          collisionAvoidance={OUTLINE_COLLISION}
          className={`pointer-events-none ${layerClass}`}
        >
          <Popover.Popup
            initialFocus={false}
            finalFocus={false}
            aria-hidden
            role="presentation"
            className="size-0 overflow-visible"
          >
            <div
              data-tour-outline=""
              className="absolute top-0 left-0 h-[calc(var(--anchor-height)+8px)]
                w-[calc(var(--anchor-width)+8px)] rounded-md border-[3px] border-dashed
                border-orange-700"
            />
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
