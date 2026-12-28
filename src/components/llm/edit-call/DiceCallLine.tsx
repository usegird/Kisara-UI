import { cva } from 'class-variance-authority';
import { Dices } from 'lucide-react';
import { useEffect, useState } from 'react';

import { diceOutcomeOf, parseDiceRoll, type DiceRoll } from '@/chat/dice-tool';
import type { EditCallRecord } from '@/chat/types';
import { t } from '@/i18n';
import { useDiceRollingStore } from '@/store/use-dice-rolling-store';

const FLICKER_MS = 80;

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

const diceIcon = cva('size-3.5 shrink-0', {
  variants: { rolling: { true: 'motion-safe:animate-bounce', false: '' } },
});

const judgementPart = cva('ml-[3ch] shrink-0 whitespace-pre tabular-nums', {
  variants: {
    revealing: {
      true: 'motion-safe:animate-in motion-safe:fade-in motion-safe:animation-duration-1000',
      false: '',
    },
  },
});

export function DiceCallLine({ call }: { readonly call: EditCallRecord }): React.ReactElement {
  const roll = parseDiceRoll(call.arguments);
  const rolling = useDiceRollingStore((state) => state.rolling.has(call.id));
  const revealing = useDiceRollingStore((state) => state.revealing.has(call.id));
  const flicker = useFlicker(rolling && roll !== null ? roll : null);
  const text =
    flicker !== null && roll !== null ? rolledText(roll, flicker) : lineText(roll, call.faces);
  const judgement =
    flicker === null && roll !== null && call.faces !== undefined
      ? judgementText(roll, call.faces)
      : null;
  return (
    <p
      className="text-muted-foreground bg-muted/40 inline-flex max-w-full flex-wrap items-center
        gap-x-1.5 self-start rounded-md border px-2 py-1 text-xs"
      aria-busy={rolling || revealing}
    >
      <Dices className={diceIcon({ rolling })} aria-hidden />
      <span className="min-w-0 tabular-nums [overflow-wrap:anywhere]">{text}</span>
      {judgement === null ? null : (
        <span className={judgementPart({ revealing })}>{judgement}</span>
      )}
    </p>
  );
}

function useFlicker(roll: DiceRoll | null): readonly number[] | null {
  const [faces, setFaces] = useState<readonly number[] | null>(null);
  const count = roll?.count ?? 0;
  const sides = roll?.sides ?? 0;
  useEffect(() => {
    if (count === 0) return;
    const still = window.matchMedia(REDUCED_MOTION).matches;
    const next = (): void =>
      setFaces(
        still ? [] : Array.from({ length: count }, () => Math.floor(Math.random() * sides) + 1),
      );
    next();
    if (still) return () => setFaces(null);
    const timer = window.setInterval(next, FLICKER_MS);
    return () => {
      window.clearInterval(timer);
      setFaces(null);
    };
  }, [count, sides]);
  return count === 0 ? null : faces;
}

function lineText(roll: DiceRoll | null, faces: readonly number[] | undefined): string {
  if (roll === null) return t('llm.dice.invalid');
  if (faces === undefined) return t('llm.dice.pending', { notation: notationOf(roll) });
  return rolledText(roll, faces);
}

function judgementText(roll: DiceRoll, faces: readonly number[]): string | null {
  const { check } = roll;
  if (check === null) return null;
  const outcome = diceOutcomeOf(roll, faces);
  const sign = check.modifier < 0 ? '-' : '+';
  return t('llm.dice.judgement', {
    total: String(outcome.total),
    modifier: `${sign}${String(Math.abs(check.modifier))}`,
    target: String(check.target),
    result: t(outcome.passed === true ? 'llm.dice.success' : 'llm.dice.failure'),
  });
}

function rolledText(roll: DiceRoll, faces: readonly number[]): string {
  const shown = faces.length === 0 ? '…' : faces.join(', ');
  const rolled = t('llm.dice.rolled', { notation: notationOf(roll), faces: shown });
  return roll.purpose.length > 0
    ? t('llm.dice.withPurpose', { purpose: roll.purpose, rolled })
    : rolled;
}

function notationOf(roll: DiceRoll): string {
  return `${String(roll.count)}d${String(roll.sides)}`;
}
