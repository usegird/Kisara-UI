import { normalizeInRange } from '@/lib/clamp';
import { isRecord } from '@/lib/guards';
import type { ToolDefinition } from '@/port/llm-port';

export const ROLL_DICE_TOOL = 'roll_dice';

const MAX_COUNT = 20;
const SIDES = { min: 2, max: 1000 } as const;

export const DICE_WAIT_SECONDS = { initial: 3, min: 0, max: 10 } as const;

const SUCCESS_RULES = ['atLeast', 'atMost'] as const;

const DESCRIPTION =
  'Roll dice for checks or chance instead of inventing numbers. State the roll and target in ' +
  'your text first. With target, it adds modifier and judges success; without, it returns ' +
  'faces and total only.';

export type SuccessRule = (typeof SUCCESS_RULES)[number];

export interface DiceCheck {
  readonly modifier: number;
  readonly target: number;
  readonly success: SuccessRule;
}

export interface DiceRoll {
  readonly count: number;
  readonly sides: number;
  readonly purpose: string;
  readonly check: DiceCheck | null;
}

export interface DiceOutcome {
  readonly total: number;
  readonly value: number;
  readonly passed: boolean | null;
}

export function diceToolOf(): ToolDefinition {
  return {
    type: 'function',
    function: {
      name: ROLL_DICE_TOOL,
      description: DESCRIPTION,
      parameters: {
        type: 'object',
        properties: {
          count: {
            type: 'integer',
            description: `1-${String(MAX_COUNT)}`,
          },
          sides: {
            type: 'integer',
            description: `${String(SIDES.min)}-${String(SIDES.max)}`,
          },
          purpose: { type: 'string', description: 'What it decides' },
          ...CHECK_PROPERTIES,
        },
        required: ['count', 'sides', 'purpose'],
      },
    },
  };
}

const CHECK_PROPERTIES = {
  modifier: {
    type: 'integer',
    description: 'Added to total',
  },
  target: {
    type: 'integer',
    description: 'Omit for a raw roll',
  },
  success: {
    type: 'string',
    enum: [...SUCCESS_RULES],
    description: 'Default atLeast',
  },
};

export function parseDiceRoll(args: string): DiceRoll | null {
  let raw: unknown;
  try {
    raw = JSON.parse(args);
  } catch {
    return null;
  }
  if (!isRecord(raw)) return null;
  const { count, sides, purpose } = raw;
  if (!isIntegerIn(count, 1, MAX_COUNT) || !isIntegerIn(sides, SIDES.min, SIDES.max)) return null;
  return {
    count,
    sides,
    purpose: typeof purpose === 'string' ? purpose.trim() : '',
    check: checkOf(raw),
  };
}

export function normalizeDiceWait(value: unknown): number {
  return normalizeInRange(value, DICE_WAIT_SECONDS);
}

export function rollDice(roll: DiceRoll, random: () => number): number[] {
  return Array.from({ length: roll.count }, () => Math.floor(random() * roll.sides) + 1);
}

export function diceOutcomeOf(roll: DiceRoll, faces: readonly number[]): DiceOutcome {
  const total = faces.reduce((sum, face) => sum + face, 0);
  const { check } = roll;
  if (check === null) return { total, value: total, passed: null };
  const value = total + check.modifier;
  const passed = check.success === 'atLeast' ? value >= check.target : value <= check.target;
  return { total, value, passed };
}

export function diceResultText(
  roll: DiceRoll | null,
  faces: readonly number[] | undefined,
): string {
  if (roll === null) return 'The arguments could not be read. Give integer "count" and "sides".';
  if (faces === undefined) return 'Not rolled yet.';
  const notation = `${String(roll.count)}d${String(roll.sides)}`;
  const outcome = diceOutcomeOf(roll, faces);
  const rolled = `Rolled ${notation}: ${faces.join(', ')} (total ${String(outcome.total)}).`;
  const { check } = roll;
  if (check === null) return rolled;
  const sign = check.modifier < 0 ? '-' : '+';
  const added = `${String(outcome.total)} ${sign} ${String(Math.abs(check.modifier))}`;
  const rule = check.success === 'atLeast' ? 'or more' : 'or less';
  const result = outcome.passed === true ? 'success' : 'failure';
  const target = `target ${String(check.target)} ${rule}`;
  return `${rolled} ${added} = ${String(outcome.value)}, ${target}: ${result}.`;
}

function checkOf(raw: Readonly<Record<string, unknown>>): DiceCheck | null {
  const { modifier, target, success } = raw;
  if (typeof target !== 'number' || !Number.isInteger(target)) return null;
  return {
    modifier: typeof modifier === 'number' && Number.isInteger(modifier) ? modifier : 0,
    target,
    success: SUCCESS_RULES.find((rule) => rule === success) ?? SUCCESS_RULES[0],
  };
}

function isIntegerIn(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}
