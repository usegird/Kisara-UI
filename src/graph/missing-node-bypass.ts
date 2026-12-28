import { isConvertibleIn } from '@/graph/node-convert/node-convert';
import { toApiPrompt, type ApiPromptDiagnostic } from '@/graph/to-api-prompt';
import {
  NODE_MODE,
  nodeMode,
  subgraphDefinitions,
  type NodeDefinitionMap,
  type SubgraphDefinition,
  type Workflow,
  type WorkflowNode,
} from '@/graph/types';

const BLOCKING_CODES: ReadonlySet<ApiPromptDiagnostic['code']> = new Set([
  'unknown-class',
  'missing-input',
  'dangling-reference',
  'no-output-node',
]);

const UNSENT_CODES: ReadonlySet<ApiPromptDiagnostic['code']> = new Set([
  'unresolved-widgets',
  'misaligned-widgets',
]);

const PROMPT_ID_SEPARATOR = ':';

export interface PromptNodeRef {
  readonly id: string;
  readonly classType: string;
}

export interface UnrunnableNodes {
  readonly missing: readonly PromptNodeRef[];
  readonly convertible: readonly PromptNodeRef[];
}

export interface MissingBypassPlan extends UnrunnableNodes {
  readonly dependents: readonly PromptNodeRef[];
  readonly runnable: boolean;
}

export function unrunnableNodesOf(
  workflow: Workflow,
  definitions: NodeDefinitionMap,
  diagnostics: readonly ApiPromptDiagnostic[],
): UnrunnableNodes {
  const missing: PromptNodeRef[] = [];
  const convertible: PromptNodeRef[] = [];
  for (const { code, nodeId, classType } of diagnostics) {
    const unknown = code === 'unknown-class';
    if (!unknown && !UNSENT_CODES.has(code)) continue;
    const node = { id: nodeId, classType };
    if (isConvertible(workflow, definitions, nodeId)) convertible.push(node);
    else if (unknown) missing.push(node);
  }
  return { missing, convertible };
}

function isConvertible(
  workflow: Workflow,
  definitions: NodeDefinitionMap,
  promptId: string,
): boolean {
  const subgraphs = subgraphDefinitions(workflow);
  const found = scopeOf(workflow, subgraphs, promptId);
  if (found === null) return false;
  const level =
    found.scope === null ? workflow : subgraphs.find((entry) => entry.id === found.scope);
  return level !== undefined && isConvertibleIn(level, found.nodeId, definitions);
}

export function planMissingBypass(
  workflow: Workflow,
  definitions: NodeDefinitionMap,
  { missing, convertible }: UnrunnableNodes,
): MissingBypassPlan {
  const bypassed = new Set([...missing, ...convertible].map((node) => node.id));
  const dependents: PromptNodeRef[] = [];
  for (;;) {
    const { diagnostics } = toApiPrompt(bypassPromptNodes(workflow, [...bypassed]), definitions);
    const lacking = diagnostics.filter(
      (diagnostic) => diagnostic.code === 'missing-input' && !bypassed.has(diagnostic.nodeId),
    );
    if (lacking.length === 0) {
      const runnable = !diagnostics.some((diagnostic) => BLOCKING_CODES.has(diagnostic.code));
      return { missing, convertible, dependents, runnable };
    }
    for (const { nodeId, classType } of lacking) {
      if (bypassed.has(nodeId)) continue;
      bypassed.add(nodeId);
      dependents.push({ id: nodeId, classType });
    }
  }
}

export function bypassPromptNodes(workflow: Workflow, promptIds: readonly string[]): Workflow {
  const definitions = subgraphDefinitions(workflow);
  const targets = new Map<string | null, Set<number>>();
  for (const promptId of promptIds) {
    const found = scopeOf(workflow, definitions, promptId);
    if (found === null) continue;
    const ids = targets.get(found.scope) ?? new Set<number>();
    ids.add(found.nodeId);
    targets.set(found.scope, ids);
  }

  const outer = withBypassed(workflow.nodes, targets.get(null));
  const inner = definitions.map((definition) => {
    const nodes = withBypassed(definition.nodes, targets.get(definition.id));
    return nodes === definition.nodes ? definition : { ...definition, nodes };
  });
  const innerChanged = inner.some((definition, index) => definition !== definitions[index]);
  if (outer === workflow.nodes && !innerChanged) return workflow;
  return {
    ...workflow,
    nodes: outer,
    ...(innerChanged ? { definitions: { ...workflow.definitions, subgraphs: inner } } : {}),
  };
}

function scopeOf(
  workflow: Workflow,
  definitions: readonly SubgraphDefinition[],
  promptId: string,
): { readonly scope: string | null; readonly nodeId: number } | null {
  const path = promptId.split(PROMPT_ID_SEPARATOR).map(Number);
  if (path.some((id) => !Number.isInteger(id))) return null;
  let nodes: readonly WorkflowNode[] = workflow.nodes;
  let scope: string | null = null;
  for (const instanceId of path.slice(0, -1)) {
    const instance = nodes.find((node) => node.id === instanceId);
    const definition = definitions.find((entry) => entry.id === instance?.type);
    if (definition === undefined) return null;
    nodes = definition.nodes;
    scope = definition.id;
  }
  const nodeId = path.at(-1);
  return nodeId === undefined ? null : { scope, nodeId };
}

function withBypassed(nodes: WorkflowNode[], ids: Set<number> | undefined): WorkflowNode[] {
  if (ids === undefined) return nodes;
  let changed = false;
  const next = nodes.map((node) => {
    if (!ids.has(node.id) || nodeMode(node) === NODE_MODE.bypass) return node;
    changed = true;
    return { ...node, mode: NODE_MODE.bypass };
  });
  return changed ? next : nodes;
}
