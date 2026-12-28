import { appliesValue, definitionOf, valueNamesOf } from '@/graph/frontend-nodes/frontend-nodes';
import { targetFieldOf } from '@/graph/frontend-nodes/value-target';
import {
  nodeInputs,
  nodeOutputs,
  type InputDefinition,
  type LinkId,
  type NodeDefinition,
  type NodeDefinitionMap,
  type ResolvedLink,
  type SubgraphDefinition,
  type WorkflowNode,
  type WorkflowNodeInput,
} from '@/graph/types';

const VALUE_WIDGET = 'value';

const FILTER_WIDGET = 'control_filter_list';

const NO_SUBGRAPHS: ReadonlyMap<string, SubgraphDefinition> = new Map();

const CONTROLLED_TYPES = new Set(['INT', 'FLOAT', 'COMBO']);

export interface BorrowedSource {
  readonly ownType: string;
  readonly classType: string;
  readonly inputName: string;
}

export interface LevelIndex {
  readonly nodes: readonly WorkflowNode[];
  readonly links: ReadonlyMap<LinkId, ResolvedLink>;
  readonly subgraphs?: ReadonlyMap<string, SubgraphDefinition> | undefined;
}

export function nodeDefinitionOf(
  definitions: NodeDefinitionMap,
  level: LevelIndex,
  node: WorkflowNode,
): NodeDefinition | undefined {
  if (!appliesValue(node.type)) return definitionOf(definitions, node.type);
  const source = borrowedSourceOf(level, node);
  return source === null ? undefined : borrowedDefinition(definitions, source);
}

export function borrowedSourceOf(level: LevelIndex, node: WorkflowNode): BorrowedSource | null {
  const target = appliesValue(node.type) ? firstTargetOf(level, node) : null;
  const field = target && targetFieldOf(target, level.subgraphs ?? NO_SUBGRAPHS);
  if (!field) return null;
  return { ownType: node.type, classType: field.node.type, inputName: field.name };
}

export interface FirstTarget {
  readonly node: WorkflowNode;
  readonly slot: number;
  readonly input: WorkflowNodeInput;
}

export function firstTargetOf(level: LevelIndex, node: WorkflowNode): FirstTarget | null {
  for (const linkId of nodeOutputs(node)[0]?.links ?? []) {
    const link = level.links.get(linkId);
    if (!link) continue;
    const target = level.nodes.find((candidate) => candidate.id === link.targetId);
    const input = nodeInputs(target)[link.targetSlot];
    if (target && input) return { node: target, slot: link.targetSlot, input };
  }
  return null;
}

const borrowed = new WeakMap<NodeDefinition, Map<string, NodeDefinition | undefined>>();

export function borrowedDefinition(
  definitions: NodeDefinitionMap,
  source: BorrowedSource,
): NodeDefinition | undefined {
  const target = definitionOf(definitions, source.classType);
  if (!target) return undefined;
  const cache = borrowed.get(target) ?? new Map<string, NodeDefinition | undefined>();
  borrowed.set(target, cache);
  const key = `${source.ownType}\n${source.inputName}`;
  if (!cache.has(key)) cache.set(key, createBorrowed(target, source));
  return cache.get(key);
}

export function appliedValueOf(node: WorkflowNode): unknown {
  return Array.isArray(node.widgets_values) ? (node.widgets_values as unknown[])[0] : undefined;
}

function createBorrowed(
  target: NodeDefinition,
  source: BorrowedSource,
): NodeDefinition | undefined {
  const input = findInput(target.inputs, source.inputName);
  if (!input) return undefined;
  const controlled = CONTROLLED_TYPES.has(input.type);
  const value: InputDefinition = {
    name: VALUE_WIDGET,
    type: input.type,
    required: true,
    isWidget: true,
    options: input.options,
    config: controlled
      ? { ...input.config, control_after_generate: input.config.control_after_generate || true }
      : input.config,
  };
  const filter: InputDefinition = {
    name: FILTER_WIDGET,
    type: 'STRING',
    required: true,
    isWidget: true,
    options: null,
    config: {},
  };
  const outputType = input.slotType ?? input.type;
  return {
    name: source.ownType,
    displayName: valueNamesOf(source.ownType)?.displayName ?? source.ownType,
    category: '',
    module: '',
    inputs: input.type === 'COMBO' ? [value, filter] : [value],
    outputs: [{ name: outputType, type: outputType }],
    outputNode: false,
  };
}

function findInput(inputs: readonly InputDefinition[], name: string): InputDefinition | undefined {
  for (const input of inputs) {
    if (input.name === name) return input;
    for (const branch of input.branches ?? []) {
      const inner = findInput(branch.inputs, name);
      if (inner) return inner;
    }
  }
  return undefined;
}
