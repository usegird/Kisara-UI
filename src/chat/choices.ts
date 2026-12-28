import { CONSULT_USES, type ConsultUse } from '@/chat/consult';
import type { OfferedChoices } from '@/chat/types';

export type ChoiceAction =
  | {
      readonly kind: 'consult';
      readonly use: ConsultUse;
      readonly plot?: boolean;
    }
  | { readonly kind: 'reply'; readonly text: string };

export type ChoiceIcon = 'consult' | 'reply';

export interface Choice {
  readonly key: string;
  readonly label: string;
  readonly description?: string;
  readonly icon: ChoiceIcon;
  readonly action: ChoiceAction;
}

export const TEMPLATE_CHOICES: readonly Choice[] = CONSULT_USES.filter(
  (use) => use !== 'blank',
).flatMap((use): Choice[] => [
  { key: `consult-${use}`, label: use, icon: 'consult', action: { kind: 'consult', use } },
  ...(use === 'story'
    ? [
        {
          key: 'consult-plot',
          label: 'plot',
          icon: 'consult' as const,
          action: { kind: 'consult' as const, use, plot: true },
        },
      ]
    : []),
]);

export function offeredChoicesOf(offered: OfferedChoices | null): Choice[] {
  return (offered?.options ?? []).map((option, index) => {
    const text = `${String(index + 1)}. ${option}`;
    return {
      key: `offered-${String(index)}`,
      label: text,
      ...(offered?.question === undefined ? {} : { description: offered.question }),
      icon: 'reply',
      action: { kind: 'reply', text },
    };
  });
}
