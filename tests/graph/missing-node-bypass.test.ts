import { describe, expect, it } from 'vitest';

import { builtinTemplateSection, loadBuiltinWorkflow } from '@/graph/builtin-workflows';
import {
  bypassPromptNodes,
  planMissingBypass,
  unrunnableNodesOf,
} from '@/graph/missing-node-bypass';
import { parseWorkflow } from '@/graph/normalize';
import { toApiPrompt } from '@/graph/to-api-prompt';
import type { Workflow, WorkflowLink } from '@/graph/types';

import { definition, definitionMap, socket, widget } from '../helpers/definitions';
import { loadDefinitions } from '../helpers/fixtures';
import { node } from '../helpers/workflow';

const IMAGE_OUT = [{ name: 'out', type: 'IMAGE' }];
const definitions = definitionMap(
  definition('Src', [], { outputs: IMAGE_OUT }),
  definition('Mid', [socket('in', 'IMAGE')], { outputs: IMAGE_OUT }),
  definition('Out', [socket('in', 'IMAGE')], { outputNode: true }),
);

function chain(first: string, second: string): Workflow {
  const links: WorkflowLink[] = [
    [1, 1, 0, 2, 0, 'IMAGE'],
    [2, 2, 0, 3, 0, 'IMAGE'],
  ];
  return {
    nodes: [
      node(1, first, { inputs: [], outputs: [{ name: 'out', type: 'IMAGE', links: [1] }] }),
      node(2, second, {
        inputs: [{ name: 'in', type: 'IMAGE', link: 1 }],
        outputs: [{ name: 'out', type: 'IMAGE', links: [2] }],
      }),
      node(3, 'Out', { inputs: [{ name: 'in', type: 'IMAGE', link: 2 }], outputs: [] }),
    ],
    links,
  };
}

function planOf(workflow: Workflow): ReturnType<typeof planMissingBypass> {
  const { diagnostics } = toApiPrompt(workflow, definitions);
  return planMissingBypass(
    workflow,
    definitions,
    unrunnableNodesOf(workflow, definitions, diagnostics),
  );
}

describe('planMissingBypass', () => {
  it('素通しできる足りないノードだけなら、それだけをバイパスにして送れる', () => {
    const workflow = chain('Src', 'Gone');
    const plan = planOf(workflow);

    expect(plan.missing.map((entry) => entry.id)).toEqual(['2']);
    expect([plan.dependents.length, plan.runnable]).toEqual([0, true]);
    const { prompt } = toApiPrompt(bypassPromptNodes(workflow, ['2']), definitions);
    expect(prompt['3']?.inputs.in).toEqual(['1', 0]);
  });

  it('素通しで入力が欠けるノードも一緒に挙げ、出力が残らなければ送れない', () => {
    const plan = planOf(chain('Gone', 'Mid'));

    expect(plan.missing.map((entry) => entry.id)).toEqual(['1']);
    expect(plan.dependents.map((entry) => entry.id)).toEqual(['2', '3']);
    expect(plan.runnable).toBe(false);
  });
});

describe('bypassPromptNodes', () => {
  it('subgraph の中のノードは定義を書き換え、見つからない id では同じものを返す', () => {
    const inner = node(5, 'Gone');
    const workflow: Workflow = {
      nodes: [node(9, 'sg-1')],
      links: [],
      definitions: { subgraphs: [{ id: 'sg-1', name: 'inner', nodes: [inner], links: [] }] },
    };

    const next = bypassPromptNodes(workflow, ['9:5']);

    expect(next.definitions?.subgraphs?.[0]?.nodes[0]?.mode).toBe(4);
    expect(next.nodes[0]?.mode).toBeUndefined();
    expect(bypassPromptNodes(workflow, ['9:7', '8'])).toBe(workflow);
  });
});

describe('標準のノードへ変換できるノード', () => {
  const LORA = 'Power Lora Loader (rgthree)';
  const SEED = 'Seed (rgthree)';
  const known = definitionMap(
    definition('Model', [], { outputs: [{ name: 'MODEL', type: 'MODEL' }] }),
    definition(LORA, [socket('model', 'MODEL')], { outputs: [{ name: 'MODEL', type: 'MODEL' }] }),
    definition(SEED, [widget('seed', 'INT')], { outputs: [{ name: 'SEED', type: 'INT' }] }),
    definition('LoraLoaderModelOnly', [
      socket('model', 'MODEL'),
      widget('lora_name', 'COMBO'),
      widget('strength_model', 'FLOAT'),
    ]),
    definition('PrimitiveInt', [widget('value', 'INT', { control_after_generate: 'fixed' })]),
    definition('Save', [socket('model', 'MODEL'), widget('seed', 'INT')], { outputNode: true }),
  );
  const nodes = (rows: unknown[]): Workflow['nodes'] => [
    node(1, 'Model', { inputs: [], outputs: [{ name: 'MODEL', type: 'MODEL', links: [1] }] }),
    node(2, LORA, {
      inputs: [{ name: 'model', type: 'MODEL', link: 1 }],
      outputs: [{ name: 'MODEL', type: 'MODEL', links: [2] }],
      widgets_values: rows,
    }),
    node(3, SEED, {
      inputs: [],
      outputs: [{ name: 'SEED', type: 'INT', links: [3] }],
      widgets_values: [42, '', '', ''],
    }),
    node(4, 'Save', {
      inputs: [
        { name: 'model', type: 'MODEL', link: 2 },
        { name: 'seed', type: 'INT', link: 3, widget: { name: 'seed' } },
      ],
      outputs: [],
      widgets_values: [7],
    }),
  ];
  const links: WorkflowLink[] = [
    [1, 1, 0, 2, 0, 'MODEL'],
    [2, 2, 0, 4, 0, 'MODEL'],
    [3, 3, 0, 4, 1, 'INT'],
  ];
  const ROWS = [{}, { on: true, lora: 'a.safetensors', strength: 1 }, ''];
  const find = (workflow: Workflow): ReturnType<typeof unrunnableNodesOf> =>
    unrunnableNodesOf(workflow, known, toApiPrompt(workflow, known).diagnostics);

  it('値を送れなければ変換できるノードとして挙げ、バイパスにすると素通しと受ける側の値で送る', () => {
    const workflow: Workflow = { nodes: nodes(ROWS), links };
    const plan = planMissingBypass(workflow, known, find(workflow));

    expect(plan.missing).toEqual([]);
    expect(plan.convertible.map((entry) => entry.id).sort()).toEqual(['2', '3']);
    expect([plan.dependents.length, plan.runnable]).toEqual([0, true]);
    const { prompt } = toApiPrompt(bypassPromptNodes(workflow, ['2', '3']), known);
    expect(prompt['4']?.inputs).toEqual({ model: ['1', 0], seed: 7 });
  });

  it('変換できない形のノードは挙げない（既定値で送る今の扱いのまま）', () => {
    const workflow: Workflow = { nodes: nodes([{ on: true, lora: 'a', strength: 'x' }]), links };
    expect(find(workflow).convertible.map((entry) => entry.id)).toEqual(['3']);
  });

  it('subgraph の中の変換できるノードも、実行の形の id で挙げる', () => {
    const workflow: Workflow = {
      nodes: [node(9, 'sg-1')],
      links: [],
      definitions: { subgraphs: [{ id: 'sg-1', name: 'inner', nodes: nodes(ROWS), links }] },
    };
    expect(
      find(workflow)
        .convertible.map((entry) => entry.id)
        .sort(),
    ).toEqual(['9:2', '9:3']);
  });
});

describe('Impact Pack の無い接続先での標準のワークフロー', () => {
  it('Impact のノードをバイパスにすれば、Positive Prompt の文を本体のノードで読んで送れる', async () => {
    const entry = builtinTemplateSection().templates.find(
      (item) => item.name === 'kisara-sdxl-a1111',
    );
    const loading = entry === undefined ? null : loadBuiltinWorkflow(entry);
    if (loading === null) throw new Error('no builtin');
    const workflow = parseWorkflow(await loading);
    const known = loadDefinitions();
    const { diagnostics } = toApiPrompt(workflow, known);
    const plan = planMissingBypass(
      workflow,
      known,
      unrunnableNodesOf(workflow, known, diagnostics),
    );

    expect(plan.missing.map((item) => item.id).sort()).toEqual(['10', '11', '3']);
    expect([plan.dependents.length, plan.runnable]).toEqual([0, true]);

    const { prompt } = toApiPrompt(bypassPromptNodes(workflow, ['3', '10', '11']), known);
    expect(prompt['23']?.inputs.string).toEqual(['15', 0]);
    expect(prompt['24']?.inputs.text).toEqual(['23', 0]);
    expect(prompt['6']?.inputs.positive).toEqual(['24', 0]);
  });
});
