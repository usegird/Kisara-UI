import { describe, expect, it } from 'vitest';

import { formatDateTokens, withFilenameTokens } from '@/graph/filename-tokens';
import type { ApiPrompt } from '@/graph/to-api-prompt';
import type { Workflow } from '@/graph/types';

import { bareNode } from '../helpers/workflow';

const NOW = new Date(2026, 1, 1, 9, 1, 1);

const workflow: Workflow = {
  nodes: [
    bareNode({ id: 3, type: 'KSampler', title: 'Sampler' }),
    bareNode({
      id: 4,
      type: 'CheckpointLoaderSimple',
      properties: { 'Node name for S&R': 'Ckpt' },
    }),
  ],
  links: [],
};

function promptWith(prefix: string): ApiPrompt {
  return {
    '3': { class_type: 'KSampler', inputs: { seed: 42, sampler_name: 'euler' } },
    '4': { class_type: 'CheckpointLoaderSimple', inputs: { ckpt_name: 'sub/model.safetensors' } },
    '9': { class_type: 'SaveImage', inputs: { filename_prefix: prefix, images: ['8', 0] } },
  };
}

describe('日時の書式', () => {
  it('年は 4 桁・2 桁、ほかは記号の数だけ 0 で埋める（時は 24 時間）', () => {
    expect(formatDateTokens('yyyy-MM-dd', NOW)).toBe('2026-02-01');
    expect(formatDateTokens('yy/M/d hh-mm-ss', NOW)).toBe('26/2/1 09-01-01');
  });
});

describe('保存の名前の欄の差し込み', () => {
  it('日時とノードの欄の値を展開し、ノードの欄の値のファイル名に使えない文字は _ にする', () => {
    const prompt = promptWith('%date:yyyy-MM-dd%/%Sampler.seed%_%Ckpt.ckpt_name%');
    const next = withFilenameTokens(prompt, workflow, NOW);
    expect(next['9']?.inputs.filename_prefix).toBe('2026-02-01/42_sub_model.safetensors');
    expect(prompt['9']?.inputs.filename_prefix).toContain('%date:');
  });

  it('分からない差し込みとサーバーが展開する差し込みはそのまま、差し込みが無ければ同じ物を返す', () => {
    const next = withFilenameTokens(promptWith('%width%_%Nope.seed%_%a.b.c%'), workflow, NOW);
    expect(next['9']?.inputs.filename_prefix).toBe('%width%_%Nope.seed%_%a.b.c%');
    const plain = promptWith('ComfyUI');
    expect(withFilenameTokens(plain, workflow, NOW)).toBe(plain);
  });
});
