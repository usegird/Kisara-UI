import { socketInputs } from '@/graph/create-node';
import { typesMatch } from '@/graph/slot-types';
import type { NodeDefinition } from '@/graph/types';

export type ConnectSide = 'input' | 'output';

export interface SlotChoice {
  readonly slot: number;
  readonly name: string;
  readonly type: string;
}

export function slotChoices(
  definition: NodeDefinition,
  type: string,
  side: ConnectSide,
): SlotChoice[] {
  const slots =
    side === 'input'
      ? socketInputs(definition).map((input) => ({ name: input.name, type: input.type }))
      : definition.outputs.map((output) => ({ name: output.name, type: output.type }));

  return slots
    .map((slot, index) => ({ slot: index, name: slot.name, type: slot.type }))
    .filter((choice) => typesMatch(choice.type, type));
}

export function autoSlot(choices: readonly SlotChoice[]): number | null {
  return choices.length === 1 ? (choices[0]?.slot ?? null) : null;
}

export function needsChoice(choices: readonly SlotChoice[]): boolean {
  return choices.length > 1;
}
