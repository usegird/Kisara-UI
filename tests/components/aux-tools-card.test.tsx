// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { AuxToolsCard } from '@/components/llm/prompt/AuxToolsCard';
import { auxFeaturesOf } from '@/components/llm/side-panel/aux-tools';
import type { ToolDefinition } from '@/port/llm-port';

function tool(name: string): ToolDefinition {
  return { type: 'function', function: { name, description: 'D.', parameters: {} } };
}

afterEach(cleanup);

describe('補助ツールの枠', () => {
  it('構成/辞書の更新だけ、ツールごとの名前とトークン数を内訳で出す', () => {
    const features = auxFeaturesOf(
      {
        expression: null,
        choice: [tool('offer_choices')],
        dice: [],
        edit: [tool('propose_prompt_edit'), tool('write_dictionary')],
        web: null,
      },
      1,
    );
    const edit = features.find((feature) => feature.row === 'edit');
    expect(edit?.parts?.map((part) => part.name)).toEqual([
      'propose_prompt_edit',
      'write_dictionary',
    ]);
    expect(edit?.tokens).toBe((edit?.parts ?? []).reduce((sum, part) => sum + part.tokens, 0));
    expect(features.find((feature) => feature.row === 'choice')?.parts).toBeUndefined();

    render(<AuxToolsCard features={features} open onToggle={() => undefined} />);
    expect(screen.getByText('- propose_prompt_edit')).toBeTruthy();
    expect(screen.getByText('- write_dictionary').closest('ul')?.className).toContain('pl-4');
  });
});
