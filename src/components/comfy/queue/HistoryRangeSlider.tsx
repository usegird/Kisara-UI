import { Slider } from '@base-ui/react/slider';
import { useState } from 'react';

import { PERCENT } from '@/components/ui/units';
import { t } from '@/i18n';

export interface HistoryRangeSliderProps {
  readonly names: readonly string[];
  readonly labels: readonly string[];
  readonly upTo: string | null;
  readonly from: string | null;
  readonly onChange: (upTo: string | null, from: string | null) => void;
}

type Range = readonly [newest: number, oldest: number];

export function HistoryRangeSlider({
  names,
  labels,
  upTo,
  from,
  onChange,
}: HistoryRangeSliderProps): React.ReactElement {
  const last = names.length - 1;
  const positionOf = (name: string | null, fallback: number): number =>
    name === null ? fallback : last - Math.max(0, names.indexOf(name));
  const chosen: Range = [positionOf(upTo, 0), positionOf(from, last)];
  const [dragging, setDragging] = useState<Range | null>(null);
  const range = dragging ?? chosen;
  const nameAt = (value: number): string | null => names[last - value] ?? null;

  return (
    <Slider.Root
      className="group/slider min-w-0 flex-1"
      min={0}
      max={last}
      step={1}
      value={range}
      thumbCollisionBehavior="none"
      onValueChange={(value) => setDragging(rangeOf(value, last))}
      onValueCommitted={(value) => {
        setDragging(null);
        const [newest, oldest] = rangeOf(value, last);
        onChange(newest <= 0 ? null : nameAt(newest), oldest >= last ? null : nameAt(oldest));
      }}
    >
      <Slider.Control className="flex h-6 w-full items-end px-1.5 pb-1.5">
        <Slider.Track className="bg-muted-foreground/40 relative h-0.5 w-full rounded-full">
          <RangeThumb index={0} position={range[0]} last={last} labels={labels} />
          <RangeThumb index={1} position={range[1]} last={last} labels={labels} />
        </Slider.Track>
      </Slider.Control>
    </Slider.Root>
  );
}

function RangeThumb({
  index,
  position,
  last,
  labels,
}: {
  readonly index: 0 | 1;
  readonly position: number;
  readonly last: number;
  readonly labels: readonly string[];
}): React.ReactElement {
  const label = labels[last - position];
  const atEnd = index === 0 ? position <= 0 : position >= last;
  const all = atEnd || label === undefined;
  const spoken = all
    ? t('history.panel.rangeAll')
    : t(index === 0 ? 'history.panel.rangeUpTo' : 'history.panel.rangeFrom', { date: label });
  const shift = last <= 0 ? 0 : (position / last) * PERCENT;

  return (
    <Slider.Thumb
      index={index}
      className="group/thumb h-3.5 w-3"
      getAriaLabel={() =>
        t(index === 0 ? 'history.panel.rangeLabel' : 'history.panel.rangeFromLabel')
      }
      getAriaValueText={() => spoken}
    >
      <svg
        viewBox="0 0 12 14"
        className="pointer-events-none size-full -translate-y-1.5 drop-shadow-sm"
        aria-hidden
      >
        <path
          d="M0.5 0.5h11v7.5L6 13.5 0.5 8z"
          className="fill-background dark:fill-foreground/85 stroke-border group-has-[:focus-visible]/thumb:stroke-ring
            group-has-[:focus-visible]/thumb:stroke-2"
        />
      </svg>
      <span
        className="bg-popover text-popover-foreground pointer-events-none absolute top-5 left-1/2
          z-20 hidden rounded-md border px-1.5 py-0.5 text-2xs whitespace-nowrap shadow-sm
          group-has-[:focus-visible]/thumb:block group-data-[dragging]/thumb:block"
        style={{ transform: `translateX(-${String(shift)}%)` }}
        aria-hidden
      >
        {all ? t('history.panel.rangeAll') : label}
      </span>
    </Slider.Thumb>
  );
}

function rangeOf(value: number | readonly number[], last: number): Range {
  if (typeof value === 'number') return [value, last];
  return [value[0] ?? 0, value[1] ?? last];
}
