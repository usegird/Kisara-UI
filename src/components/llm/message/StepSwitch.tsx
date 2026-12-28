import { ChevronLeft, ChevronRight } from 'lucide-react';

import { t, type MessageKey } from '@/i18n';

const ICON_BUTTON = `text-muted-foreground hover:text-foreground hover:bg-muted inline-flex size-6
  items-center justify-center rounded disabled:pointer-events-none disabled:opacity-40`;

const UNIT_TEXT = {
  candidate: {
    previous: 'llm.chat.previous',
    next: 'llm.chat.next',
    position: 'llm.chat.candidate',
  },
  round: {
    previous: 'llm.rawData.previous',
    next: 'llm.rawData.next',
    position: 'llm.rawData.round',
  },
} as const satisfies Record<string, Record<'previous' | 'next' | 'position', MessageKey>>;

export interface StepSwitchProps {
  readonly unit?: keyof typeof UNIT_TEXT | undefined;
  readonly index: number;
  readonly count: number;
  readonly nextDisabled?: boolean | undefined;
  readonly onStep: (delta: -1 | 1) => void;
}

export function StepSwitch({
  unit = 'candidate',
  index,
  count,
  nextDisabled,
  onStep,
}: StepSwitchProps): React.ReactElement {
  const text = UNIT_TEXT[unit];
  return (
    <span className="text-muted-foreground mr-1 inline-flex items-center text-xs tabular-nums">
      <button
        type="button"
        className={ICON_BUTTON}
        disabled={index === 0}
        aria-label={t(text.previous)}
        title={t(text.previous)}
        onClick={() => onStep(-1)}
      >
        <ChevronLeft className="size-3.5" aria-hidden />
      </button>
      <span aria-label={t(text.position, { index: index + 1, count })}>
        {index + 1}/{count}
      </span>
      <button
        type="button"
        className={ICON_BUTTON}
        disabled={nextDisabled ?? index === count - 1}
        aria-label={t(text.next)}
        title={t(text.next)}
        onClick={() => onStep(1)}
      >
        <ChevronRight className="size-3.5" aria-hidden />
      </button>
    </span>
  );
}
