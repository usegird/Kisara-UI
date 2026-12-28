import { createNode } from '@/graph/create-node';
import type { NodeConverter } from '@/graph/node-convert/convert-types';
import { nodeOutputs, type NodeDefinition, type WorkflowNode } from '@/graph/types';
import { widgetValueList, writeWidgetByName, writeWidgetValue } from '@/graph/widgets';

const SOURCE_TYPE = 'Seed (rgthree)';
const TARGET_TYPE = 'PrimitiveInt';
const RANDOM_EACH_TIME = -1;
const RANDOM_START = 0;

export const seedConverter: NodeConverter = {
  sources: [SOURCE_TYPE],
  plan: (_workflow, node, definitions) => {
    const target = definitions.get(TARGET_TYPE);
    const seed = widgetValueList(node)[0];
    if (target === undefined || typeof seed !== 'number' || !Number.isSafeInteger(seed)) {
      return null;
    }
    if (seed < 0 && seed !== RANDOM_EACH_TIME) return null;
    const replaced = primitiveOf(node, target, seed);
    if (replaced === null) return null;
    return {
      targets: [TARGET_TYPE],
      nodeIds: [node.id],
      apply: (workflow) => ({
        ...workflow,
        nodes: workflow.nodes.map((item) => (item.id === node.id ? replaced : item)),
      }),
    };
  },
};

function primitiveOf(
  node: WorkflowNode,
  target: NodeDefinition,
  seed: number,
): WorkflowNode | null {
  const random = seed === RANDOM_EACH_TIME;
  const created = createNode(target, node.id, node.pos);
  const valued = writeWidgetValue(created, target, 'value', random ? RANDOM_START : seed);
  const controlled =
    valued &&
    writeWidgetByName(valued, target, 'control_after_generate', random ? 'randomize' : 'fixed');
  if (!controlled) return null;
  const links = nodeOutputs(node)[0]?.links ?? [];
  const outputs = nodeOutputs(controlled).map((output, at) =>
    at === 0 ? { ...output, links } : output,
  );
  return {
    ...controlled,
    outputs,
    ...(node.mode === undefined ? {} : { mode: node.mode }),
    ...(node.title === undefined ? {} : { title: node.title }),
  };
}
