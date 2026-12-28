import { afterEach, describe, expect, it } from 'vitest';

import { createNode } from '@/graph/create-node';
import { buildNodeDefinitions } from '@/graph/node-definition';
import { nodeInputs } from '@/graph/types';
import { useDefinitionsStore } from '@/store/use-definitions-store';
import { useGraphStore } from '@/store/use-graph-store';

import { batchImagesRaw } from '../helpers/definitions';
import { node } from '../helpers/workflow';

const definitions = buildNodeDefinitions({ BatchImagesNode: batchImagesRaw() });

afterEach(() => {
  useGraphStore.getState().clear();
  useDefinitionsStore.of('').setState({ definitions: new Map() });
});

function slotNames(): string[] {
  const found = useGraphStore.getState().workflow?.nodes.find((entry) => entry.id === 2);
  return nodeInputs(found).map((input) => input.name);
}

describe('繋ぐたびに増える入力を繋ぐ', () => {
  it('定義の入力名の口に繋ぐと、組 0 の口にして次の組を足す', () => {
    const definition = definitions.get('BatchImagesNode');
    if (!definition) throw new Error('定義が読めない');
    useDefinitionsStore.of('').setState({ definitions });
    useGraphStore.getState().loadWorkflow({
      nodes: [node(1, 'Src', { inputs: [] }), createNode(definition, 2)],
      links: [],
    });
    expect(slotNames()).toEqual(['images']);

    useGraphStore.getState().connect(1, 0, 2, 0);
    expect(slotNames()).toEqual(['images.image0', 'images.image1']);
  });
});
