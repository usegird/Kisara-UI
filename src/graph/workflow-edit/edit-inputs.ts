import { appInputOrder, moveAppInput } from '@/graph/app-input-order';
import { promptNodeIdFor, withAppValue } from '@/graph/app-input-values';
import {
  APP_INPUT_SPANS,
  removeAppInputs,
  setAppInputHeight,
  setAppInputSpan,
  toggleAppInput,
  type AppInputRef,
} from '@/graph/app-inputs';
import { syncChoiceInputs } from '@/graph/choice-inputs';
import { inLevel } from '@/graph/level-edit';
import type { NodeRow } from '@/graph/rows';
import { writeSubgraphWidget } from '@/graph/subgraph';
import { writeOuterValue } from '@/graph/subgraph-values';
import {
  subgraphDefinitions,
  type NodeDefinitionMap,
  type Workflow,
  type WorkflowNode,
} from '@/graph/types';
import { writeWidgetValue } from '@/graph/widgets';
import type { EditHandler } from '@/graph/workflow-edit/edit-nodes';
import { targetNodeOf, targetRowOf, type EditTargetNode } from '@/graph/workflow-edit/edit-target';
import { EditError, type EditDraft, type EditOperation } from '@/graph/workflow-edit/edit-types';
import { checkRowValue } from '@/graph/workflow-edit/edit-value';
import { nodeRefOf } from '@/graph/workflow-edit/node-ref';

export const setInputEdit: EditHandler = (draft, operation, definitions) => {
  const target = targetNodeOf(draft, definitions, operation.node);
  const row = valueRowOf(target, definitions, operation);
  const { value } = operation;
  checkRowValue(row, value);
  if (row.appInput) {
    const promptId = promptNodeIdFor(target.id, row);
    const values = withAppValue(draft.values, promptId, row.widgetName, value);
    return { workflow: draft.workflow, values, node: nodeRefOf(target.id), value };
  }
  const workflow = writeRow({ workflow: draft.workflow, definitions, target, row }, value);
  if (workflow === null) throw new EditError('input_unresolved', row.name);
  return { workflow, node: nodeRefOf(target.id), value };
};

export const addAppInputEdit: EditHandler = (draft, operation, definitions) => {
  const target = targetNodeOf(draft, definitions, operation.node);
  if (target.levelId !== null) throw new EditError('app_input_unavailable');
  const row = targetRowOf(target, definitions, operation.input);
  requireWidget(row);
  if (row.appInput) throw new EditError('already_app_input', row.name);
  const ref = { nodeId: target.id, widgetName: row.widgetName };
  const added = toggleAppInput(draft.workflow, ref.nodeId, ref.widgetName);
  const workflow = movedBefore({ ...draft, workflow: added }, operation, ref, definitions);
  return { workflow, node: nodeRefOf(target.id) };
};

export const removeAppInputEdit: EditHandler = (draft, operation, definitions) => {
  const { target, row } = appRowOf(draft, operation, definitions);
  const ref = { nodeId: target.id, widgetName: row.widgetName };
  return {
    workflow: removeAppInputs(draft.workflow, [ref]),
    values: withAppValue(draft.values, promptNodeIdFor(target.id, row), row.widgetName, undefined),
    node: nodeRefOf(target.id),
  };
};

export const setAppInputEdit: EditHandler = (draft, operation, definitions) => {
  const { target, row } = appRowOf(draft, operation, definitions);
  const { hasValue, value, width, height, before } = operation;
  if (!hasValue && width === undefined && height === undefined && before === undefined) {
    throw new EditError('missing_field', 'value, width, height or before');
  }
  if (hasValue) checkRowValue(row, value);
  if (width !== undefined && (width < 1 || width > APP_INPUT_SPANS)) {
    throw new EditError('out_of_range', `width 1..${String(APP_INPUT_SPANS)}`);
  }
  const { id: nodeId } = target;
  const { widgetName } = row;
  let workflow = draft.workflow;
  if (width !== undefined) workflow = setAppInputSpan(workflow, nodeId, widgetName, width);
  if (height !== undefined) workflow = setAppInputHeight(workflow, nodeId, widgetName, height);
  workflow = movedBefore({ ...draft, workflow }, operation, { nodeId, widgetName }, definitions);
  const promptId = promptNodeIdFor(nodeId, row);
  return {
    workflow,
    values: hasValue ? withAppValue(draft.values, promptId, widgetName, value) : draft.values,
    node: nodeRefOf(nodeId),
    ...(hasValue ? { value } : {}),
  };
};

function valueRowOf(
  target: EditTargetNode,
  definitions: NodeDefinitionMap,
  operation: EditOperation,
): NodeRow {
  const row = targetRowOf(target, definitions, operation.input);
  requireWidget(row);
  if (!operation.hasValue) throw new EditError('missing_field', 'value');
  return row;
}

function requireWidget(row: NodeRow): void {
  if (row.kind === 'link') throw new EditError('input_is_linked', row.name);
  if (row.kind === 'socket') throw new EditError('input_needs_link', row.name);
  if (row.kind === 'unresolved' || row.target === null) {
    throw new EditError('input_unresolved', row.name);
  }
}

function appRowOf(
  draft: EditDraft,
  operation: EditOperation,
  definitions: NodeDefinitionMap,
): { readonly target: EditTargetNode; readonly row: NodeRow } {
  const target = targetNodeOf(draft, definitions, operation.node);
  const row = targetRowOf(target, definitions, operation.input);
  if (!row.appInput) throw new EditError('not_app_input', row.name);
  return { target, row };
}

function movedBefore(
  draft: EditDraft,
  operation: EditOperation,
  from: AppInputRef,
  definitions: NodeDefinitionMap,
): Workflow {
  const { before } = operation;
  if (before === undefined || before.length === 0) return draft.workflow;
  const at = before.indexOf('/');
  if (at < 0) throw new EditError('missing_field', 'before (node/input)');
  const over = appRowOf(
    draft,
    { ...operation, node: before.slice(0, at), input: before.slice(at + 1) },
    definitions,
  );
  const to = { nodeId: over.target.id, widgetName: over.row.widgetName };
  return moveAppInput(draft.workflow, from, dropPlaceBefore(draft.workflow, from, to));
}

function dropPlaceBefore(workflow: Workflow, from: AppInputRef, to: AppInputRef): AppInputRef {
  const order = appInputOrder(workflow);
  const indexOf = (ref: AppInputRef): number =>
    order.findIndex(
      ({ nodeId, widgetName }) => nodeId === ref.nodeId && widgetName === ref.widgetName,
    );
  let at = indexOf(to);
  if (indexOf(from) > at) return to;
  if (from.nodeId !== to.nodeId) while (order[at - 1]?.nodeId === to.nodeId) at -= 1;
  return order[at - 1] ?? to;
}

function writeRow(
  at: {
    readonly workflow: Workflow;
    readonly definitions: NodeDefinitionMap;
    readonly target: EditTargetNode;
    readonly row: NodeRow;
  },
  value: unknown,
): Workflow | null {
  const { workflow, definitions, target, row } = at;
  const place = row.target;
  if (place === null) return null;
  if (place.kind === 'subgraph') {
    const innerDefinition = definitions.get(place.innerClassType);
    if (!innerDefinition) return null;
    const { subgraphId, innerNodeId } = place;
    const ref = {
      subgraphId,
      innerNodeId,
      innerDefinition,
      widgetName: place.widgetName ?? row.widgetName,
    };
    return writeSubgraphWidget(workflow, ref, value);
  }
  let written = false;
  const next = inLevel(workflow, target.levelId, (level) => {
    const node = writtenNode(level, at, value);
    if (node === null) return level;
    written = true;
    const replaced = {
      ...level,
      nodes: level.nodes.map((candidate) => (candidate.id === target.id ? node : candidate)),
    };
    return target.definition ? syncChoiceInputs(replaced, target.id, target.definition) : replaced;
  });
  return written ? next : null;
}

function writtenNode(
  level: Workflow,
  at: { readonly target: EditTargetNode; readonly row: NodeRow },
  value: unknown,
): WorkflowNode | null {
  const { target, row } = at;
  if (row.target?.kind === 'instance') {
    const definition = subgraphDefinitions(level).find((sub) => sub.id === target.node.type);
    return definition ? writeOuterValue(target.node, definition, row.target.slot, value) : null;
  }
  return target.definition
    ? writeWidgetValue(target.node, target.definition, row.widgetName, value)
    : null;
}
