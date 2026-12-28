import { beforeEach, describe, expect, it } from 'vitest';

import { useGraphStore } from '@/store/use-graph-store';
import { selectTabReport, useRunReportStore } from '@/store/use-run-report-store';
import { useTabsStore } from '@/store/use-tabs-store';

import { definition, definitionMap, widget } from '../helpers/definitions';
import { node } from '../helpers/workflow';

const definitions = definitionMap(
  definition('PrimitiveInt', [widget('value', 'INT', { control_after_generate: 'fixed' })], {
    outputs: [{ name: 'INT', type: 'INT' }],
  }),
);

const seedWorkflow = {
  nodes: [
    node(1, 'Seed (rgthree)', {
      inputs: [],
      outputs: [{ name: 'SEED', type: 'INT', links: [] }],
      widgets_values: [7, '', '', ''],
    }),
  ],
  links: [],
};

beforeEach(() => {
  useGraphStore.getState().clear();
});

describe('ノードの変換', () => {
  it('変換は取り消しの 1 手で戻る', () => {
    useGraphStore.getState().loadWorkflow(seedWorkflow);
    useGraphStore.getState().convertNode(1, definitions);
    expect(useGraphStore.getState().workflow?.nodes[0]?.type).toBe('PrimitiveInt');

    expect(useGraphStore.getState().undo()).toBe(true);
    expect(useGraphStore.getState().workflow?.nodes[0]?.type).toBe('Seed (rgthree)');
  });

  it('変換したノードの前の実行の注意を外し、ほかのノードの注意は残す', () => {
    const note = { code: 'unresolved-widgets' as const, classType: 'X', message: 'm' };
    useRunReportStore.getState().begin(useTabsStore.getState().activeId, [
      { ...note, nodeId: '1' },
      { ...note, nodeId: '2' },
    ]);
    useRunReportStore.getState().dropDiagnostics(useTabsStore.getState().activeId, [1]);
    expect(
      selectTabReport(
        useRunReportStore.getState(),
        useTabsStore.getState().activeId,
      ).diagnostics.map((item) => item.nodeId),
    ).toEqual(['2']);
  });
});
