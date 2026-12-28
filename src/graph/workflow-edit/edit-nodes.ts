import { placeNewNode } from '@/graph/add-placement';
import { createNode, withNewNode } from '@/graph/create-node';
import {
  groupIndexOf,
  groupKeyAt,
  renameGroup,
  setGroupColor,
  workflowGroups,
} from '@/graph/groups';
import { groupKeyIn, inLevel } from '@/graph/level-edit';
import {
  customColorPair,
  NODE_COLOR_OPTIONS,
  writeNodeSettings,
  type NodeSettingsPatch,
} from '@/graph/node-settings';
import { groupNodes, orderedNodeIds, ungroup } from '@/graph/order';
import { moveTarget } from '@/graph/order-move';
import { removeNodesFromLevel } from '@/graph/remove-nodes';
import { searchDefinitions } from '@/graph/search';
import { innerGroupKey } from '@/graph/subgraph-display';
import { sharedLevel, subgraphLevel } from '@/graph/subgraph-level';
import { NODE_MODE, type NodeDefinitionMap, type NodeId, type Workflow } from '@/graph/types';
import { targetNodeOf } from '@/graph/workflow-edit/edit-target';
import {
  EditError,
  type EditCandidates,
  type EditDraft,
  type EditOperation,
  type FloatingNodes,
} from '@/graph/workflow-edit/edit-types';
import { nodeRefOf } from '@/graph/workflow-edit/node-ref';
import { placeFloating } from '@/graph/workflow-edit/place-added';
import { freshRef } from '@/graph/workflow-edit/sent-names';
import { nextNodeId } from '@/graph/workflow-ids';

export interface EditStep {
  readonly workflow: Workflow;
  readonly refs?: EditDraft['refs'] | undefined;
  readonly values?: EditDraft['values'] | undefined;
  readonly floating?: FloatingNodes | undefined;
  readonly node?: string | undefined;
  readonly group?: string | undefined;
  readonly value?: unknown;
}

export type EditHandler = (
  draft: EditDraft,
  operation: EditOperation,
  definitions: NodeDefinitionMap,
) => EditStep;

const REF_NAME = /^[A-Za-z][\w-]*$/;
const CLASS_CANDIDATES = 5;

const MODES: Readonly<Record<string, number>> = {
  active: NODE_MODE.normal,
  mute: NODE_MODE.mute,
  bypass: NODE_MODE.bypass,
};

export function classCandidates(
  definitions: NodeDefinitionMap,
  name: string,
): EditCandidates | undefined {
  const found = searchDefinitions(definitions, name, { limit: CLASS_CANDIDATES });
  if (found.length === 0) return undefined;
  return { kind: 'definition', names: found.map((definition) => definition.name) };
}

export const addNodeEdit: EditHandler = (draft, operation, definitions) => {
  const { classType = '', ref, after, title } = operation;
  if (classType.length === 0) throw new EditError('missing_field', 'classType');
  const definition = definitions.get(classType);
  if (!definition) {
    throw new EditError('unknown_class', classType, classCandidates(definitions, classType));
  }
  if (ref !== undefined && (!REF_NAME.test(ref) || draft.refs.has(ref))) {
    throw new EditError('bad_ref', ref);
  }
  const anchor =
    after === undefined || after.length === 0
      ? null
      : targetNodeOf(draft, definitions, after, 'after');
  let added: NodeId = 0;
  const workflow = inLevel(draft.workflow, anchor?.levelId ?? null, (level) => {
    added = nextNodeId(level);
    const node = createNode(definition, added);
    const next = withNewNode(level, title ? { ...node, title } : node);
    const beside = anchor === null ? undefined : ({ nodeId: anchor.id, side: 'after' } as const);
    return placeNewNode(next, added, beside, undefined);
  });
  const refs = new Map(draft.refs).set(ref ?? freshRef(draft.refs), added);
  const floating = new Map(draft.floating).set(added, anchor?.id ?? null);
  return { workflow, refs, floating, node: nodeRefOf(added) };
};

export const removeNodeEdit: EditHandler = (draft, operation, definitions) => {
  const target = targetNodeOf(draft, definitions, operation.node);
  const options = { outer: target.levelId === null, keepLinks: operation.keepLinks === true };
  const workflow = inLevel(draft.workflow, target.levelId, (level) =>
    removeNodesFromLevel(level, [target.id], options),
  );
  return { workflow, node: nodeRefOf(target.id) };
};

export const setNodeEdit: EditHandler = (draft, operation, definitions) => {
  const target = targetNodeOf(draft, definitions, operation.node);
  const { title, mode, color } = operation;
  if (title === undefined && mode === undefined && color === undefined) {
    throw new EditError('missing_field', 'title, mode or color');
  }
  const patch: NodeSettingsPatch = { ...modePatch(mode), ...colorPatch(color) };
  const workflow = inLevel(draft.workflow, target.levelId, (level) => ({
    ...level,
    nodes: level.nodes.map((node) => {
      if (node.id !== target.id) return node;
      const next = writeNodeSettings(node, patch);
      return title === undefined ? next : { ...next, title };
    }),
  }));
  return { workflow, node: nodeRefOf(target.id) };
};

export const moveNodeEdit: EditHandler = (current, operation, definitions) => {
  const draft = placeFloating(current);
  const target = targetNodeOf(draft, definitions, operation.node);
  const { after } = operation;
  if (after === undefined) throw new EditError('missing_field', 'after');
  const toTop = after.length === 0;
  const first = orderedNodeIds(target.level)[0];
  const over = toTop ? first : targetNodeOf(draft, definitions, after, 'after').id;
  if (over === undefined || over === target.id) throw new EditError('nothing_changed');
  if (sharedLevel([target.id, over]) === undefined) throw new EditError('crosses_subgraph');
  const workflow = inLevel(draft.workflow, target.levelId, (level) =>
    moveTarget(
      level,
      { kind: 'node', id: target.id },
      { over: { kind: 'node', id: over }, side: toTop ? 'before' : 'after' },
    ),
  );
  const floating = withoutIds(draft.floating, [target.id, over]);
  return { workflow, floating, node: nodeRefOf(target.id) };
};

export const groupEdit: EditHandler = (current, operation, definitions) => {
  const draft = placeFloating(current);
  const refs = operation.nodes ?? [];
  if (refs.length === 0) throw new EditError('missing_field', 'nodes');
  const ids = refs.map((ref) => targetNodeOf(draft, definitions, ref, 'nodes').id);
  const levelId = sharedLevel(ids);
  if (levelId === undefined) throw new EditError('crosses_subgraph');
  let key = '';
  const workflow = inLevel(draft.workflow, levelId, (level) => {
    const next = groupNodes(level, ids);
    const index = workflowGroups(next).length - 1;
    key = groupKeyAt(next, index);
    return withGroupLook(next, index, operation);
  });
  const floating = withoutIds(draft.floating, ids);
  return { workflow, floating, group: levelId === null ? key : innerGroupKey(levelId, key) };
};

export const setGroupEdit: EditHandler = (draft, operation) => {
  if (operation.title === undefined && operation.color === undefined) {
    throw new EditError('missing_field', 'title or color');
  }
  return editGroup(draft, operation, (level, index) => withGroupLook(level, index, operation));
};

export const ungroupEdit: EditHandler = (draft, operation) =>
  editGroup(draft, operation, (level, index) => ungroup(level, index));

function withoutIds(floating: FloatingNodes, ids: readonly NodeId[]): FloatingNodes {
  return new Map([...floating].filter(([id]) => !ids.includes(id)));
}

function editGroup(
  draft: EditDraft,
  operation: EditOperation,
  edit: (level: Workflow, index: number) => Workflow,
): EditStep {
  const key = operation.group;
  if (key === undefined || key.length === 0) throw new EditError('missing_field', 'group');
  const target = groupKeyIn(key);
  const level =
    target.level === null ? draft.workflow : subgraphLevel(draft.workflow, target.level);
  const index = level ? groupIndexOf(level, target.key) : -1;
  if (index < 0) throw new EditError('unknown_group', key);
  const workflow = inLevel(draft.workflow, target.level, (current) => edit(current, index));
  return { workflow, group: key };
}

function withGroupLook(level: Workflow, index: number, operation: EditOperation): Workflow {
  const { title, color } = operation;
  const named = title === undefined ? level : renameGroup(level, index, title);
  return color === undefined ? named : setGroupColor(named, index, groupColorOf(color));
}

function groupColorOf(color: string): string | null {
  if (color.length === 0) return null;
  const option = NODE_COLOR_OPTIONS.find((candidate) => candidate.key === color);
  const picked = option?.groupcolor ?? customColorPair(color)?.bgcolor;
  if (picked === undefined) throw unknownColor(color);
  return picked;
}

function modePatch(mode: string | undefined): NodeSettingsPatch {
  if (mode === undefined) return {};
  const value = Object.hasOwn(MODES, mode) ? MODES[mode] : undefined;
  if (value === undefined) throw new EditError('unknown_mode', mode);
  return { mode: value };
}

function colorPatch(color: string | undefined): NodeSettingsPatch {
  if (color === undefined) return {};
  if (color.length === 0) return { color: null, bgcolor: null };
  const option = NODE_COLOR_OPTIONS.find((candidate) => candidate.key === color);
  const pair = option ?? customColorPair(color);
  if (!pair) throw unknownColor(color);
  return { color: pair.color, bgcolor: pair.bgcolor };
}

function unknownColor(color: string): EditError {
  const names = NODE_COLOR_OPTIONS.map((option) => option.key);
  return new EditError('unknown_color', `${color} (use #rrggbb or: ${names.join(', ')})`);
}
