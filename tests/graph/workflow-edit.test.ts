import { describe, expect, it } from 'vitest';

import { appInputOrder } from '@/graph/app-input-order';
import { linkIndex } from '@/graph/link-read';
import { orderedNodeIds } from '@/graph/order';
import type { NodeDefinitionMap } from '@/graph/types';
import { cardNumbersOf } from '@/graph/workflow-edit/card-numbers';
import {
  applyOperations,
  arrangeDraft,
  createDraft,
  createEmptyDraft,
} from '@/graph/workflow-edit/edit-apply';
import { parseWorkflowEdit } from '@/graph/workflow-edit/edit-parse';
import { draftProblems, editResultPart } from '@/graph/workflow-edit/edit-result';
import type { EditDraft, EditOutcome } from '@/graph/workflow-edit/edit-types';
import { changedLinks } from '@/graph/workflow-edit/lookup-workflow';
import { NO_LOOKUP_SCOPES } from '@/graph/workflow-edit/scopes';
import { screenShifts, sentNamesOf } from '@/graph/workflow-edit/sent-names';

import { definition, definitionMap, socket, widget } from '../helpers/definitions';

const DEFINITIONS: NodeDefinitionMap = definitionMap(
  definition(
    'Loader',
    [{ ...widget('file', 'COMBO'), options: ['a.safetensors', 'b.safetensors'] }],
    { outputs: [{ name: 'MODEL', type: 'MODEL' }] },
  ),
  definition('Text', [widget('text', 'STRING', { multiline: true }), socket('clip', 'CLIP')], {
    outputs: [{ name: 'COND', type: 'COND' }],
  }),
  definition(
    'Sampler',
    [
      socket('model', 'MODEL'),
      socket('positive', 'COND'),
      widget('steps', 'INT', { default: 20, min: 1, max: 100 }),
      { ...widget('kind', 'COMBO'), options: ['euler', 'heun'] },
    ],
    { outputs: [{ name: 'LATENT', type: 'LATENT' }] },
  ),
  definition('Loop', [socket('latent', 'LATENT')], {
    outputs: [{ name: 'MODEL', type: 'MODEL' }],
  }),
  definition('Save', [socket('latent', 'LATENT'), widget('name', 'STRING')], { outputNode: true }),
);

type Raw = Record<string, unknown>;

function run(
  draft: EditDraft,
  ...operations: readonly Raw[]
): { draft: EditDraft; outcomes: readonly EditOutcome[] } {
  const parsed = parseWorkflowEdit(JSON.stringify({ title: 't', operations }));
  if (parsed === null) throw new Error('引数を読めない');
  return applyOperations(draft, parsed.operations, DEFINITIONS);
}

const errorsOf = (outcomes: readonly EditOutcome[]): string[] =>
  outcomes.map((outcome) => (outcome.ok ? 'ok' : outcome.error));

function chain(): EditDraft {
  const { draft, outcomes } = run(
    createEmptyDraft(),
    { action: 'addNode', ref: 'load', classType: 'Loader' },
    { action: 'addNode', ref: 'sample', classType: 'Sampler' },
    { action: 'addNode', ref: 'save', classType: 'Save' },
    { action: 'connect', from: 'load', output: 'MODEL', node: 'sample', input: 'model' },
    { action: 'connect', from: 'sample', output: 'LATENT', node: 'save', input: 'latent' },
  );
  expect(errorsOf(outcomes)).toEqual(['ok', 'ok', 'ok', 'ok', 'ok']);
  return { ...draft, cards: cardNumbersOf(draft.workflow) };
}

describe('変更案に操作を当てる', () => {
  it('書いていない欄は変えず、空の文字で埋めた ref と mode は書いていないものとして読む', () => {
    const { draft, outcomes } = run(
      createEmptyDraft(),
      { action: 'addNode', classType: 'Loader', ref: '' },
      { action: 'setNode', node: 'new1', color: '#ff0000' },
      { action: 'setNode', node: 'new1', title: '題', mode: '' },
    );
    expect(errorsOf(outcomes)).toEqual(['ok', 'ok', 'ok']);
    expect(draft.workflow.nodes[0]).toMatchObject({ title: '題', bgcolor: '#ff0000' });
  });

  it('足すときにコメントを付けられ、番号と同じ形の名前は付けられない', () => {
    const { draft, outcomes } = run(
      createEmptyDraft(),
      { action: 'addNode', classType: 'Loader', title: '題' },
      { action: 'addNode', classType: 'Loader', ref: '#1' },
    );
    expect(errorsOf(outcomes)).toEqual(['ok', 'bad_ref']);
    expect(draft.workflow.nodes[0]).toMatchObject({ title: '題' });
  });

  it('`#` の付かない数字と id は当てない', () => {
    const wrong = ['2', 'id2', 2].map((node) => ({ action: 'removeNode', node }));
    const { draft, outcomes } = run(chain(), ...wrong);
    expect(errorsOf(outcomes)).toEqual(['unknown_node', 'unknown_node', 'unknown_node']);
    expect(draft.workflow.nodes).toHaveLength(3);
  });

  it('前に足して番号がずれても、送った番号のまま同じノードに当て、つながりも同じ名前で返す', () => {
    const start = chain();
    const first = run(
      start,
      { action: 'addNode', classType: 'Loop', ref: 'loop', after: '#1' },
      { action: 'setInput', node: '#2', input: 'steps', value: 30 },
    );
    const second = run(
      first.draft,
      { action: 'setInput', node: '#2', input: 'steps', value: 40 },
      { action: 'connect', from: 'loop', output: 'MODEL', node: '#2', input: 'model' },
    );
    expect(errorsOf([...first.outcomes, ...second.outcomes])).toEqual(['ok', 'ok', 'ok', 'ok']);
    const sampler = second.draft.workflow.nodes.find((node) => node.id === 2);
    expect(sampler?.widgets_values).toEqual([40, 'euler']);
    expect(changedLinks(start.workflow, second.draft)).toEqual(
      expect.arrayContaining([{ node: '#2', class: 'Sampler', links: { model: 'loop/MODEL' } }]),
    );
  });

  it('まだ無いノードを ref で指して、空から組み立てられる', () => {
    const { workflow } = arrangeDraft(chain());
    expect(workflow.nodes.map((node) => node.type)).toEqual(['Loader', 'Sampler', 'Save']);
    expect(orderedNodeIds(workflow)).toEqual([1, 2, 3]);
    expect([...linkIndex(workflow.links).values()].map((l) => [l.originId, l.targetId])).toEqual([
      [1, 2],
      [2, 3],
    ]);
  });

  it('元のワークフローを書き換えない', () => {
    const base = chain().workflow;
    const before = JSON.stringify(base);
    run(createDraft(base, new Map()), { action: 'removeNode', node: '#2' });
    expect(JSON.stringify(base)).toBe(before);
  });

  it('1 件が当てられなくても残りを続け、理由を返す', () => {
    const { draft, outcomes } = run(
      chain(),
      { action: 'setInput', node: '#2', input: 'steps', value: 200 },
      { action: 'setInput', node: '#2', input: 'steps', value: '30' },
      { action: 'setInput', node: '#2', input: 'kind', value: 'eulr' },
      { action: 'setInput', node: '#2', input: 'step', value: 3 },
      { action: 'setInput', node: '#2', input: 'model', value: 3 },
      { action: 'setInput', node: '#9', input: 'steps', value: 3 },
      { action: 'addNode', classType: 'Nope' },
      { action: 'dance' },
      { action: 'setInput', node: '#2', input: 'steps', value: 30 },
    );
    expect(errorsOf(outcomes)).toEqual([
      'out_of_range',
      'wrong_value_type',
      'not_an_option',
      'unknown_input',
      'input_is_linked',
      'unknown_node',
      'unknown_class',
      'unreadable',
      'ok',
    ]);
    expect(draft.workflow.nodes[1]?.widgets_values).toEqual([30, 'euler']);
  });

  it('線をつなぐ欄が足りなければ、足りない欄を 1 度に全部返す', () => {
    const { outcomes } = run(
      chain(),
      { action: 'connect', from: 'load', output: 'MODEL', node: '', nodes: [], before: '' },
      { action: 'connect', from: 'load', output: 'MODEL', node: 'sample', input: 'model' },
    );
    expect(outcomes[0]).toMatchObject({ error: 'missing_field', detail: 'node, input' });
    expect(errorsOf(outcomes)).toEqual(['missing_field', 'ok']);
  });

  it('型の合わない線と輪になる線は張らない', () => {
    const { outcomes } = run(
      chain(),
      { action: 'addNode', ref: 'loop', classType: 'Loop' },
      { action: 'connect', from: 'load', output: 'MODEL', node: 'sample', input: 'positive' },
      { action: 'connect', from: 'sample', output: 'LATENT', node: 'loop', input: 'latent' },
      { action: 'connect', from: 'loop', output: 'MODEL', node: 'sample', input: 'model' },
      { action: 'connect', from: 'load', output: 'CLIP', node: 'sample', input: 'model' },
    );
    expect(errorsOf(outcomes)).toEqual([
      'ok',
      'type_mismatch',
      'ok',
      'makes_cycle',
      'unknown_output',
    ]);
  });

  it('輪のあるワークフローでも、つなぐ確かめが止まる', () => {
    const { draft } = run(
      chain(),
      { action: 'addNode', ref: 'loop', classType: 'Loop' },
      { action: 'connect', from: 'sample', output: 'LATENT', node: 'loop', input: 'latent' },
    );
    const looped = {
      ...draft.workflow,
      links: [...draft.workflow.links, [99, 4, 0, 2, 0, 'MODEL'] as const],
    };
    const { outcomes } = run(
      { ...draft, workflow: looped as unknown as EditDraft['workflow'] },
      { action: 'connect', from: 'load', output: 'MODEL', node: 'sample', input: 'model' },
    );
    expect(errorsOf(outcomes)).toEqual(['ok']);
  });

  it('アプリ入力を足し、setInput でも setAppInput でもアプリ入力の値を変える。外すと値も消える', () => {
    const added = run(
      chain(),
      { action: 'addAppInput', node: '#3', input: 'name' },
      { action: 'addAppInput', node: '#2', input: 'kind' },
      { action: 'addAppInput', node: '#2', input: 'steps', before: '#2/kind' },
      { action: 'addAppInput', node: '#2', input: 'steps' },
      { action: 'setInput', node: '#2', input: 'steps', value: 30 },
    );
    expect(added.draft.values.get('2')).toEqual({ steps: 30 });
    const set = run(added.draft, {
      action: 'setAppInput',
      node: '#2',
      input: 'steps',
      value: 40,
      width: 6,
    });
    expect(errorsOf(added.outcomes)).toEqual(['ok', 'ok', 'ok', 'already_app_input', 'ok']);
    const names = appInputOrder(added.draft.workflow).map((ref) => ref.widgetName);
    expect(names.indexOf('steps')).toBeLessThan(names.indexOf('kind'));
    expect(set.draft.values.get('2')).toEqual({ steps: 40 });
    expect(set.draft.workflow.nodes[1]?.widgets_values).toEqual([20, 'euler']);

    const removed = run(set.draft, { action: 'removeAppInput', node: '#2', input: 'steps' });
    expect(removed.draft.values.size).toBe(0);
  });

  it('ノードを消すと、頼んだときだけ前後の線をつなぎ直す', () => {
    const cut = run(chain(), { action: 'removeNode', node: '#2' });
    expect(cut.draft.workflow.nodes.map((node) => node.id)).toEqual([1, 3]);
    expect(cut.draft.workflow.links).toEqual([]);
  });

  it('グループを作り、名前を変え、解く', () => {
    const made = run(chain(), {
      action: 'group',
      nodes: ['#1', '#2'],
      title: '準備',
      color: 'blue',
    });
    const outcome = made.outcomes[0];
    const key = outcome?.ok === true ? outcome.group : undefined;
    expect(key).toBeDefined();
    const renamed = run(made.draft, { action: 'setGroup', group: key, title: '入口' });
    expect(renamed.draft.workflow.groups).toMatchObject([{ title: '入口' }]);
    const gone = run(renamed.draft, { action: 'ungroup', group: key });
    expect(gone.draft.workflow.groups).toEqual([]);
    expect(gone.draft.workflow.nodes).toHaveLength(3);
  });

  it('並べ替え・モード・色・コメントを変える', () => {
    const { draft, outcomes } = run(
      arrangeDraft(chain()),
      { action: 'moveNode', node: '#3', after: '' },
      { action: 'setNode', node: '#2', title: '本番', mode: 'bypass', color: 'red' },
      { action: 'setNode', node: '#2', mode: 'sleep' },
    );
    expect(errorsOf(outcomes)).toEqual(['ok', 'ok', 'unknown_mode']);
    expect(orderedNodeIds(draft.workflow)[0]).toBe(3);
    expect(draft.workflow.nodes.find((node) => node.id === 2)).toMatchObject({
      title: '本番',
      mode: 4,
    });
  });
});

describe('編集の結果', () => {
  it('当てられなかった物を先に並べ、許していないファイル名は近い候補に出さない', () => {
    const { draft, outcomes } = run(
      chain(),
      { action: 'setInput', node: '#2', input: 'steps', value: 5 },
      { action: 'setInput', node: '#1', input: 'file', value: 'c.safetensors' },
    );
    const names = sentNamesOf(draft);
    const problems = draftProblems(draft.workflow, DEFINITIONS, names);
    const look = { names, shown: names, links: [] };
    const hidden = editResultPart(outcomes, problems, {
      ...look,
      scopes: { ...NO_LOOKUP_SCOPES, flow: true, definitions: true },
    });
    expect(hidden.items[0]).toMatchObject({ error: 'not_an_option' });
    expect(JSON.stringify(hidden)).not.toContain('a.safetensors');
    const shown = editResultPart(outcomes, problems, {
      scopes: { ...NO_LOOKUP_SCOPES, flow: true, definitions: true, models: true },
      ...look,
    });
    expect(shown.items[1]).toMatchObject({ node: '#2' });
    expect(JSON.stringify(shown.items[0])).toContain('a.safetensors');
    expect(JSON.stringify(hidden.head)).toContain('positive');
  });

  it('送った番号と画面の番号のずれを、続きの番号ごとにまとめる', () => {
    const names = new Map([
      [1, '#1'],
      [2, '#2'],
      [3, '#3'],
      [4, '#4'],
      [5, '#4.1'],
      [9, 'scale'],
    ]);
    const shown = new Map([
      [1, '#1'],
      [9, '#2'],
      [2, '#3'],
      [3, '#4'],
      [4, '#5'],
      [5, '#5.1'],
    ]);
    expect(screenShifts(names, shown)).toEqual([
      'scale is #2 on screen',
      '#2..#4 are #3..#5 on screen',
    ]);
    expect(screenShifts(names, names)).toEqual([]);
  });
});
