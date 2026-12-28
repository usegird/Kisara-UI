import { alignSlots } from '@/graph/align-slots';
import { appInputNames, dropLinkedAppInputs } from '@/graph/app-inputs';
import { emptyWorkflow } from '@/graph/normalize';
import { arrangeByProcessing, settleLayout } from '@/graph/order';
import type { NodeDefinitionMap, NodeId, Workflow } from '@/graph/types';
import { cardNumbersOf, type CardNumbers } from '@/graph/workflow-edit/card-numbers';
import {
  addAppInputEdit,
  removeAppInputEdit,
  setAppInputEdit,
  setInputEdit,
} from '@/graph/workflow-edit/edit-inputs';
import { connectEdit, disconnectEdit } from '@/graph/workflow-edit/edit-links';
import {
  addNodeEdit,
  groupEdit,
  moveNodeEdit,
  removeNodeEdit,
  setGroupEdit,
  setNodeEdit,
  ungroupEdit,
  type EditHandler,
} from '@/graph/workflow-edit/edit-nodes';
import type { ParsedOperation } from '@/graph/workflow-edit/edit-parse';
import {
  EditError,
  type AppInputValues,
  type EditAction,
  type EditDraft,
  type EditOperation,
  type EditOutcome,
} from '@/graph/workflow-edit/edit-types';
import { nodeRefOf, parseNodeRef } from '@/graph/workflow-edit/node-ref';
import { placeFloating } from '@/graph/workflow-edit/place-added';
import { nodeIdOfName } from '@/graph/workflow-edit/sent-names';

const HANDLERS: Readonly<Record<EditAction, EditHandler>> = {
  addNode: addNodeEdit,
  removeNode: removeNodeEdit,
  setInput: setInputEdit,
  setNode: setNodeEdit,
  moveNode: moveNodeEdit,
  connect: connectEdit,
  disconnect: disconnectEdit,
  group: groupEdit,
  setGroup: setGroupEdit,
  ungroup: ungroupEdit,
  addAppInput: addAppInputEdit,
  removeAppInput: removeAppInputEdit,
  setAppInput: setAppInputEdit,
};

export interface AppliedOperations {
  readonly draft: EditDraft;
  readonly outcomes: readonly EditOutcome[];
}

export function createDraft(
  workflow: Workflow,
  values: AppInputValues,
  cards: CardNumbers = cardNumbersOf(workflow),
): EditDraft {
  return { workflow, values, refs: new Map<string, NodeId>(), cards, floating: new Map() };
}

export function createEmptyDraft(): EditDraft {
  return createDraft(emptyWorkflow(), new Map());
}

export function applyOperations(
  draft: EditDraft,
  operations: readonly ParsedOperation[],
  definitions: NodeDefinitionMap,
): AppliedOperations {
  let current = draft;
  const outcomes = operations.map(({ action, operation }, index): EditOutcome => {
    if (operation === null) return { ok: false, index, action, error: 'unreadable' };
    try {
      const applied = applyOne(current, operation, definitions);
      current = applied.draft;
      return { ...applied.outcome, index };
    } catch (error) {
      if (!(error instanceof EditError)) throw error;
      const { code, detail, candidates } = error;
      const id = nodeIdOfName(current, operation.node ?? '');
      const node = id === null ? undefined : nodeRefOf(id);
      return { ok: false, index, action, error: code, detail, candidates, node };
    }
  });
  return { draft: placeFloating(current), outcomes };
}

export function arrangeDraft(draft: EditDraft): EditDraft {
  const workflow = arrangeByProcessing(draft.workflow, undefined, { fromOrigin: true });
  return { ...draft, workflow, floating: new Map() };
}

function applyOne(
  draft: EditDraft,
  operation: EditOperation,
  definitions: NodeDefinitionMap,
): { readonly draft: EditDraft; readonly outcome: EditOutcome } {
  const step = HANDLERS[operation.action](draft, operation, definitions);
  const settled =
    step.workflow === draft.workflow
      ? step.workflow
      : dropLinkedAppInputs(settleLayout(draft.workflow, step.workflow));
  const workflow =
    settled === draft.workflow ? settled : alignSlots(draft.workflow, settled, definitions);
  const outcome: EditOutcome = {
    ok: true,
    index: 0,
    action: operation.action,
    node: step.node,
    group: step.group,
    ...(operation.hasValue ? { value: step.value } : {}),
    ...(operation.action === 'connect' && losesAppInput(draft.workflow, workflow, step.node)
      ? { leftAppInputs: true }
      : {}),
  };
  return {
    draft: {
      workflow,
      values: step.values ?? draft.values,
      refs: step.refs ?? draft.refs,
      cards: draft.cards,
      floating: step.floating ?? draft.floating,
    },
    outcome,
  };
}

function losesAppInput(before: Workflow, after: Workflow, ref: string | undefined): boolean {
  const id = ref === undefined ? null : parseNodeRef(ref);
  if (id === null) return false;
  return appInputNames(after, id).size < appInputNames(before, id).size;
}
