import { Popover } from '@base-ui/react/popover';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { OUTLINE_GAP } from '@/components/ui/tour-outline';
import { useBubbleDrag, type TourPlacement } from '@/hooks/ui/use-tour-bubble';
import { t } from '@/i18n';
import type { TourEntry } from '@/store/use-tour-store';

const BUBBLE_GAP = 8;
const ARROW_PADDING = 12;
const ESCAPE_REASON = 'escape-key';

const BUBBLE_COLLISION = { side: 'flip', align: 'shift', fallbackAxisSide: 'end' } as const;

const BUBBLE_OVERLAP = { side: 'shift', align: 'shift', fallbackAxisSide: 'none' } as const;

const NAV_BUTTON_CLASS = `text-muted-foreground hover:text-foreground rounded p-0.5
  disabled:pointer-events-none disabled:opacity-30`;

export interface TourBubbleProps {
  readonly anchor: Element | { readonly getBoundingClientRect: () => DOMRect } | null;
  readonly placement: TourPlacement;
  readonly layerClass: string;
  readonly entry: TourEntry;
  readonly titleId: string;
  readonly title: string | undefined;
  readonly body: string;
  readonly notice: string | undefined;
  readonly index: number;
  readonly total: number;
  readonly primaryLabel: string;
  readonly onPrimary: () => void;
  readonly onBack: () => void;
  readonly onNext: () => void;
  readonly onEnd: () => void;
}

export function TourBubble({
  anchor,
  placement,
  layerClass,
  entry,
  titleId,
  title,
  body,
  notice,
  index,
  total,
  primaryLabel,
  onPrimary,
  onBack,
  onNext,
  onEnd,
}: TourBubbleProps): React.ReactElement {
  const { offset, handlers } = useBubbleDrag();
  const moved = offset.x !== 0 || offset.y !== 0;
  const onOpenChange = (nextOpen: boolean, details: Popover.Root.ChangeEventDetails): void => {
    if (!nextOpen && details.reason === ESCAPE_REASON) onEnd();
  };

  return (
    <Popover.Root open={anchor !== null} onOpenChange={onOpenChange} modal={false}>
      <Popover.Portal>
        <Popover.Positioner
          anchor={anchor}
          positionMethod="fixed"
          side={placement.side}
          sideOffset={OUTLINE_GAP + BUBBLE_GAP}
          arrowPadding={ARROW_PADDING}
          collisionAvoidance={placement.fits ? BUBBLE_COLLISION : BUBBLE_OVERLAP}
          className={layerClass}
        >
          <Popover.Popup
            initialFocus={entry === 'button'}
            finalFocus={false}
            aria-labelledby={title === undefined ? undefined : titleId}
            aria-label={title === undefined ? t('tour.label') : undefined}
            data-tour-bubble=""
            {...handlers}
            style={moved ? { translate: `${String(offset.x)}px ${String(offset.y)}px` } : undefined}
            className="bg-popover text-popover-foreground flex max-h-[calc(100vh-16px)] w-72
              max-w-[calc(100vw-16px)] cursor-grab flex-col gap-2 overflow-y-auto rounded-md
              border-2 border-white p-3 text-sm shadow-lg outline-none active:cursor-grabbing
              [&_p]:cursor-auto"
          >
            {moved ? null : (
              <Popover.Arrow
                className="bg-popover size-2.5 rotate-45 border-2 border-white
                  data-[side=bottom]:-top-[7px] data-[side=left]:-right-[7px]
                  data-[side=right]:-left-[7px] data-[side=top]:-bottom-[7px]"
              />
            )}
            <StepNavigation
              index={index}
              total={total}
              onBack={onBack}
              onNext={onNext}
              onEnd={onEnd}
            />
            {title === undefined ? null : (
              <p id={titleId} className="font-semibold">
                {title}
              </p>
            )}
            <p>{body}</p>
            {notice === undefined ? null : (
              <p role="status" className="text-muted-foreground text-xs">
                {notice}
              </p>
            )}
            <div className="flex items-center">
              <Button size="sm" className="ml-auto" onClick={onPrimary}>
                {primaryLabel}
              </Button>
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

function StepNavigation({
  index,
  total,
  onBack,
  onNext,
  onEnd,
}: {
  readonly index: number;
  readonly total: number;
  readonly onBack: () => void;
  readonly onNext: () => void;
  readonly onEnd: () => void;
}): React.ReactElement {
  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        onClick={onBack}
        disabled={index === 0}
        aria-label={t('tour.back')}
        title={t('tour.back')}
        className={NAV_BUTTON_CLASS}
      >
        <ChevronLeft className="size-4" aria-hidden />
      </button>
      <span className="text-muted-foreground text-xs tabular-nums">
        {t('tour.progress', { current: index + 1, total })}
      </span>
      <button
        type="button"
        onClick={onNext}
        disabled={index === total - 1}
        aria-label={t('tour.forward')}
        title={t('tour.forward')}
        className={NAV_BUTTON_CLASS}
      >
        <ChevronRight className="size-4" aria-hidden />
      </button>
      <button
        type="button"
        onClick={onEnd}
        aria-label={t('tour.close')}
        title={t('tour.close')}
        className={`${NAV_BUTTON_CLASS} ml-auto`}
      >
        <X className="size-4" aria-hidden />
      </button>
    </div>
  );
}
