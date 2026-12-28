import { describe, expect, it } from 'vitest';

import { searchTerms } from '@/lib/search-terms';
import type { RunHistoryFile } from '@/port/run-history';
import { matchesRunHistory } from '@/queue/run-history-search';

const FILE: RunHistoryFile = {
  workflows: {
    w: {
      name: 'Portrait',
      model: ['sd/Base.safetensors'],
      lora: ['style.safetensors'],
      other: ['vae.pt'],
      nodes: { '1': ['KSampler', 'memo'] },
      seeds: [['1', 'seed']],
      prompts: [['2', 'text', 'posi']],
    },
  },
  prompts: { p: ['a red Fox'] },
  runs: [{ start: 1, end: 2, paths: ['out.png'], workflow: 'w', prompt: 'p', seeds: [4242] }],
};

const matches = (query: string): boolean =>
  matchesRunHistory('My session', FILE, searchTerms(query));

describe('履歴の絞り込み', () => {
  it('名前・ワークフロー名・モデル・LoRA・その他・プロンプト・シードのどれかに当たれば残す', () => {
    for (const query of ['', 'session', 'portrait', 'base', 'STYLE', 'vae', 'fox', '4242']) {
      expect(matches(query), query).toBe(true);
    }
  });

  it('語はどれか 1 つで残し、ノード名・コメント・出力のパスは探さない', () => {
    expect(matches('bird fox')).toBe(true);
    for (const query of ['bird', 'ksampler', 'memo', 'out.png']) {
      expect(matches(query), query).toBe(false);
    }
  });
});
