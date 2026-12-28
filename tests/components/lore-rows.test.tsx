// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import type { LoreEntry } from '@/chat/lore';
import { LoreRow } from '@/components/llm/prompt/LoreRows';

import { loreEntry } from '../helpers/llm';

afterEach(cleanup);

function shown(patch: Partial<LoreEntry>): { text: string; tip: string } {
  const entry = loreEntry({ comment: 'Gate', content: 'C', ...patch });
  render(
    <ul>
      <LoreRow
        row={{
          kind: 'entry',
          key: 'k',
          dictionary: 'Aria',
          entry,
          role: 'system',
          reason: { kind: 'keys', keys: ['gate', 'guard'] },
          tokens: 18,
        }}
      />
    </ul>,
  );
  const row = screen.getByRole('listitem');
  return { text: row.textContent, tip: row.title };
}

describe('理由', () => {
  it('発動率が 100% 未満なら、行にも指したときの理由にも、頭に発動率を付ける', () => {
    const { text, tip } = shown({ probability: 30 });
    expect(text).toContain('(30%: gate)');
    expect(tip).toContain('30%: gate, guard');
  });

  it('発動率が 100% なら付けない', () => {
    const { text, tip } = shown({ probability: 100 });
    expect(text).toContain('(gate)');
    expect(tip).not.toContain('%');
  });
});
