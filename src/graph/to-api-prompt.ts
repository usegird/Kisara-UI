import { flattenWorkflow, reachableNodes, type FlatNode } from '@/graph/api-prompt-flatten';
import { unknownKindOf, type UnknownNodeKind } from '@/graph/frontend-nodes/frontend-nodes';
import type { NodeDefinitionMap, NodeId, Workflow } from '@/graph/types';
import { resolveWidgetValues } from '@/graph/widgets';
import { cardNumbersOf, cardOfRef, type CardNumbers } from '@/graph/workflow-edit/card-numbers';
import { t } from '@/i18n';
import { messageOf } from '@/lib/fault';
import { setOwn } from '@/lib/own-key';

const MISMATCH_MESSAGES = {
  'named-mismatch': 'graph.prompt.namedMismatch',
  'type-mismatch': 'graph.prompt.typeMismatch',
  'linked-choice': 'graph.prompt.linkedChoice',
} as const;

const UNKNOWN_MESSAGES = {
  'missing-server': 'graph.prompt.unknownClass',
  'group-node': 'graph.prompt.groupNode',
  'presumed-frontend': 'graph.prompt.presumedFrontend',
} as const satisfies Record<UnknownNodeKind, string>;

interface ApiPromptNode {
  class_type: string;
  inputs: Record<string, unknown>;
}

export type ApiPrompt = Record<string, ApiPromptNode>;

type ApiPromptDiagnosticCode =
  | 'unknown-class'
  | 'unresolved-widgets'
  | 'appended-defaults'
  | 'misaligned-widgets'
  | 'excluded-downstream'
  | 'missing-input'
  | 'link-type-mismatch'
  | 'no-output-node'
  | 'dangling-reference'
  | 'broken-node'
  | 'subgraph-cycle';

export interface ApiPromptDiagnostic {
  readonly code: ApiPromptDiagnosticCode;
  readonly nodeId: string;
  readonly classType: string;
  readonly message: string;
}

export interface ApiPromptResult {
  readonly prompt: ApiPrompt;
  readonly diagnostics: readonly ApiPromptDiagnostic[];
}

export function unknownNodeMessage(kind: UnknownNodeKind, type: string): string {
  return t(UNKNOWN_MESSAGES[kind], { type });
}

export function unknownNodeNotice(
  kind: UnknownNodeKind | undefined,
  type: string,
): string | undefined {
  return kind === undefined || kind === 'missing-server'
    ? undefined
    : unknownNodeMessage(kind, type);
}

export function cardIdOfPromptNode(promptNodeId: string): NodeId | null {
  const head = promptNodeId.split(':')[0];
  const id = Number(head);
  return head !== undefined && head.length > 0 && Number.isInteger(id) ? id : null;
}

export function toApiPrompt(
  workflow: Workflow,
  definitions: NodeDefinitionMap,
  numbers?: CardNumbers,
): ApiPromptResult {
  const { flat, cycles } = flattenWorkflow(workflow, definitions);
  const diagnostics: ApiPromptDiagnostic[] = cycles.map(({ id, type, name }) => ({
    code: 'subgraph-cycle',
    nodeId: id,
    classType: type,
    message: t('graph.prompt.subgraphCycle', { name }),
  }));

  const reachable = reachableNodes(flat);
  if (reachable.size === 0) {
    diagnostics.push({
      code: 'no-output-node',
      nodeId: '',
      classType: '',
      message: t('graph.prompt.noOutput'),
    });
  }

  const prompt: ApiPrompt = {};
  const excluded = new Set<string>();

  for (const id of reachable) {
    const entry = flat.get(id);
    if (!entry) continue;
    try {
      const node = buildPromptNode(entry, diagnostics, excluded);
      if (node !== null) setOwn(prompt, id, node);
    } catch (error) {
      diagnostics.push({
        code: 'broken-node',
        nodeId: id,
        classType: String(flat.get(id)?.node.type ?? ''),
        message: t('graph.prompt.brokenNode', {
          message: messageOf(error),
        }),
      });
    }
  }

  let counted = numbers;
  const cardOf = (id: string): string => {
    counted ??= cardNumbersOf(workflow);
    return cardOfRef(counted, id) ?? id;
  };
  excludeDownstream(prompt, excluded, { diagnostics, cardOf });
  if (excluded.size > 0 && !Object.keys(prompt).some((id) => isOutput(flat.get(id)))) {
    diagnostics.push({
      code: 'no-output-node',
      nodeId: '',
      classType: '',
      message: t('graph.prompt.noOutputLeft'),
    });
  }

  addDanglingReferences(prompt, { diagnostics, cardOf });
  return { prompt, diagnostics };
}

interface ReportSink {
  readonly diagnostics: ApiPromptDiagnostic[];
  readonly cardOf: (id: string) => string;
}

function buildPromptNode(
  entry: FlatNode,
  diagnostics: ApiPromptDiagnostic[],
  excluded: Set<string>,
): ApiPromptNode | null {
  const { id, definition } = entry;
  if (!definition) {
    diagnostics.push({
      code: 'unknown-class',
      nodeId: id,
      classType: entry.node.type,
      message: unknownNodeMessage(unknownKindOf(entry.node), entry.node.type),
    });
    return null;
  }
  const unresolvedOuter = [...entry.outerValues].find(([, outer]) => outer.kind === 'unresolved');
  if (unresolvedOuter) {
    excluded.add(id);
    diagnostics.push({
      code: 'misaligned-widgets',
      nodeId: id,
      classType: definition.name,
      message: t('graph.prompt.outerValueUnresolved', { name: unresolvedOuter[0] }),
    });
    return null;
  }

  const widgets = resolveWidgetValues(entry.node, definition);
  if (!widgets.ok && widgets.reason !== 'slot-count-mismatch') {
    excluded.add(id);
    diagnostics.push({
      code: 'misaligned-widgets',
      nodeId: id,
      classType: definition.name,
      message: t(MISMATCH_MESSAGES[widgets.reason]),
    });
    return null;
  }
  if (!widgets.ok) {
    diagnostics.push({
      code: 'unresolved-widgets',
      nodeId: id,
      classType: definition.name,
      message: t('graph.prompt.unresolvedWidgets', {
        expected: widgets.expected,
        actual: widgets.actual,
      }),
    });
  }
  if (widgets.ok && widgets.appended.length > 0) {
    diagnostics.push({
      code: 'appended-defaults',
      nodeId: id,
      classType: definition.name,
      message: t('graph.prompt.appendedDefaults', { names: widgets.appended.join(', ') }),
    });
  }

  reportMismatched(entry, definition.name, diagnostics);
  return { class_type: definition.name, inputs: buildInputs(entry, widgets, diagnostics) };
}

function reportMismatched(
  entry: FlatNode,
  classType: string,
  diagnostics: ApiPromptDiagnostic[],
): void {
  for (const name of entry.mismatched) {
    diagnostics.push({
      code: 'link-type-mismatch',
      nodeId: entry.id,
      classType,
      message: t('graph.prompt.linkTypeMismatch', { name }),
    });
  }
}

function buildInputs(
  entry: FlatNode,
  widgets: ReturnType<typeof resolveWidgetValues>,
  diagnostics: ApiPromptDiagnostic[],
): Record<string, unknown> {
  const inputs: Record<string, unknown> = {};
  const definition = entry.definition;
  if (!definition) return inputs;

  for (const input of widgets.inputs) {
    const source = entry.sources.get(input.name);
    if (source) {
      setOwn(inputs, input.name, [source.nodeId, source.slot]);
      continue;
    }
    const outer = entry.outerValues.get(input.name);
    if (outer?.kind === 'value') {
      setOwn(inputs, input.name, outer.value);
      continue;
    }
    if (widgets.ok && widgets.byInput.has(input.name)) {
      setOwn(inputs, input.name, widgets.byInput.get(input.name));
      continue;
    }
    if (input.autogrow) {
      const prefix = `${input.name}.`;
      const linked = [...entry.sources.keys()].filter((name) => name.startsWith(prefix)).length;
      if (!input.required || linked >= input.autogrow.min) continue;
    }
    if (input.required && widgets.ok) {
      diagnostics.push({
        code: 'missing-input',
        nodeId: entry.id,
        classType: definition.name,
        message: t('graph.prompt.missingInput', { name: input.name }),
      });
    }
  }

  addExtraWidgets(inputs, entry, widgets);

  for (const [name, source] of entry.sources) {
    if (Object.hasOwn(inputs, name)) continue;
    setOwn(inputs, name, [source.nodeId, source.slot]);
  }
  return inputs;
}

function addExtraWidgets(
  inputs: Record<string, unknown>,
  entry: FlatNode,
  widgets: ReturnType<typeof resolveWidgetValues>,
): void {
  if (!widgets.ok) return;
  for (const [name, value] of widgets.extra) {
    if (!entry.sources.has(name) && !Object.hasOwn(inputs, name)) setOwn(inputs, name, value);
  }
}

function excludeDownstream(
  prompt: ApiPrompt,
  excluded: Set<string>,
  { diagnostics, cardOf }: ReportSink,
): void {
  let changed = excluded.size > 0;
  while (changed) {
    changed = false;
    for (const [id, node] of Object.entries(prompt)) {
      const source = Object.values(node.inputs).find(
        (value) => Array.isArray(value) && typeof value[0] === 'string' && excluded.has(value[0]),
      );
      if (!Array.isArray(source)) continue;
      delete prompt[id];
      excluded.add(id);
      changed = true;
      diagnostics.push({
        code: 'excluded-downstream',
        nodeId: id,
        classType: node.class_type,
        message: t('graph.prompt.excludedDownstream', { source: cardOf(String(source[0])) }),
      });
    }
  }
}

function addDanglingReferences(prompt: ApiPrompt, { diagnostics, cardOf }: ReportSink): void {
  for (const [id, node] of Object.entries(prompt)) {
    for (const [name, value] of Object.entries(node.inputs)) {
      if (!Array.isArray(value) || typeof value[0] !== 'string') continue;
      if (value[0] in prompt) continue;

      diagnostics.push({
        code: 'dangling-reference',
        nodeId: id,
        classType: node.class_type,
        message: t('graph.prompt.danglingReference', { name, source: cardOf(value[0]) }),
      });
    }
  }
}

function isOutput(entry: FlatNode | undefined): boolean {
  return entry?.definition?.outputNode === true;
}
