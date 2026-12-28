import type { NodeDefinition, NodeDefinitionMap, NoteNotation, WorkflowNode } from '@/graph/types';
import { isRecord } from '@/lib/guards';

export type FrontendNodeKind = 'omit' | 'pass-through' | 'apply-value';

const SERVER_NODE_MARK = 'Node name for S&R';

const GROUP_NODE_PREFIX = 'workflow>';

interface ValueNodeNames {
  readonly displayName: string;
  readonly unlinkedOutput: string;
}

interface FrontendNodeRule {
  readonly kind: FrontendNodeKind;
  readonly definition?: NodeDefinition;
  readonly names?: ValueNodeNames;
}

const FRONTEND_NODES: ReadonlyMap<string, FrontendNodeRule> = new Map([
  ['Note', { kind: 'omit', definition: noteDefinition('Note', 'plain') }],
  ['MarkdownNote', { kind: 'omit', definition: noteDefinition('MarkdownNote', 'markdown') }],
  ['Reroute', { kind: 'pass-through' }],
  [
    'PrimitiveNode',
    {
      kind: 'apply-value',
      names: { displayName: 'Primitive', unlinkedOutput: 'connect to widget input' },
    },
  ],
]);

export type UnknownNodeKind = 'group-node' | 'missing-server' | 'presumed-frontend';

export function frontendKindOf(type: string): FrontendNodeKind | null {
  return FRONTEND_NODES.get(type)?.kind ?? null;
}

export function definitionOf(
  definitions: NodeDefinitionMap,
  type: string,
): NodeDefinition | undefined {
  return definitions.get(type) ?? FRONTEND_NODES.get(type)?.definition;
}

export function isFrontendNode(type: string): boolean {
  return FRONTEND_NODES.has(type);
}

export function isCardNode(type: string): boolean {
  return frontendKindOf(type) !== 'pass-through';
}

export function passesThrough(type: string): boolean {
  return frontendKindOf(type) === 'pass-through';
}

export function appliesValue(type: string): boolean {
  return frontendKindOf(type) === 'apply-value';
}

export function valueNamesOf(type: string): ValueNodeNames | undefined {
  return FRONTEND_NODES.get(type)?.names;
}

export function unknownKindOf(node: WorkflowNode): UnknownNodeKind {
  if (node.type.startsWith(GROUP_NODE_PREFIX)) return 'group-node';
  const properties = node.properties;
  if (isRecord(properties) && Object.hasOwn(properties, SERVER_NODE_MARK)) return 'missing-server';
  return 'presumed-frontend';
}

function noteDefinition(type: string, notation: NoteNotation): NodeDefinition {
  return {
    name: type,
    displayName: type,
    category: '',
    module: '',
    inputs: [
      {
        name: 'text',
        type: 'STRING',
        required: true,
        isWidget: true,
        options: null,
        config: { multiline: true },
        notation,
      },
    ],
    outputs: [],
    outputNode: false,
  };
}
