import { describe, expect, it } from 'vitest';

import { TEMPLATE_CHOICES } from '@/chat/choices';

describe('テンプレートの並び', () => {
  it('構成の相談だけを並べ、物語の後ろにプロット進行を置く（下の層を開く物は無い）', () => {
    expect(TEMPLATE_CHOICES.map((choice) => choice.icon)).toEqual(Array<string>(6).fill('consult'));
    const keys = TEMPLATE_CHOICES.map((choice) => choice.key);
    expect(keys.indexOf('consult-plot')).toBe(keys.indexOf('consult-story') + 1);
    expect(TEMPLATE_CHOICES.find((choice) => choice.key === 'consult-plot')?.action).toMatchObject({
      kind: 'consult',
      use: 'story',
      plot: true,
    });
    expect(keys).not.toContain('consult-blank');
  });
});
