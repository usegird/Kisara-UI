import { describe, expect, it } from 'vitest';

import { autoSlot, needsChoice, slotChoices } from '@/graph/connect-choice';

import { loadDefinitions } from '../helpers/fixtures';

const definitions = loadDefinitions();
const definition = (name: string) => {
  const found = definitions.get(name);
  if (!found) throw new Error(`定義が無い: ${name}`);
  return found;
};

describe('繋ぎ先の候補', () => {
  it('型の合う入力だけを、widget を除いた並びの位置で出す', () => {
    const choices = slotChoices(definition('CFGGuider'), 'CONDITIONING', 'input');

    expect(choices.map((choice) => [choice.slot, choice.name])).toEqual([
      [1, 'positive'],
      [2, 'negative'],
    ]);
  });

  it('出力は型の合うものだけを、定義の並びの位置で出す', () => {
    const choices = slotChoices(definition('LoadImage'), 'MASK', 'output');

    expect(choices.map((choice) => [choice.slot, choice.type])).toEqual([[1, 'MASK']]);
  });
});

describe('自動で繋ぐか尋ねるか', () => {
  it('合う口がちょうど 1 つなら自動で繋ぐ', () => {
    const choices = slotChoices(definition('CFGGuider'), 'MODEL', 'input');

    expect(autoSlot(choices)).toBe(0);
    expect(needsChoice(choices)).toBe(false);
  });

  it('**2 つ以上あるときは尋ねる**（positive と negative を取り違えない）', () => {
    const choices = slotChoices(definition('CFGGuider'), 'CONDITIONING', 'input');

    expect(autoSlot(choices)).toBeNull();
    expect(needsChoice(choices)).toBe(true);
  });

  it('合う口が無ければ尋ねない（繋がずに足すだけ）', () => {
    const choices = slotChoices(definition('CFGGuider'), 'IMAGE', 'input');

    expect(choices).toEqual([]);
    expect(needsChoice(choices)).toBe(false);
  });

  it('繋げる口が 1 つも無ければ尋ねない（繋がずに足すだけ）', () => {
    const choices = slotChoices(definition('LoadImage'), 'IMAGE', 'input');

    expect(choices).toEqual([]);
    expect(needsChoice(choices)).toBe(false);
  });
});
