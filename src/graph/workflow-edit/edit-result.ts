import { toApiPrompt, type ApiPromptDiagnostic } from '@/graph/to-api-prompt';
import type { NodeDefinitionMap, Workflow } from '@/graph/types';
import type { CardNumbers } from '@/graph/workflow-edit/card-numbers';
import type { ParsedOperation } from '@/graph/workflow-edit/edit-parse';
import type { EditCandidates, EditDraft, EditOutcome } from '@/graph/workflow-edit/edit-types';
import { classOfRef } from '@/graph/workflow-edit/lookup-workflow';
import { parseNodeRef } from '@/graph/workflow-edit/node-ref';
import type { ResultPart } from '@/graph/workflow-edit/result-pack';
import type { LookupScopes } from '@/graph/workflow-edit/scopes';
import { screenShifts, sentNameOf } from '@/graph/workflow-edit/sent-names';

const VALUE_HEAD = 80;
const MAX_LINKS = 20;
const MAX_PROBLEMS = 20;

export function draftProblems(
  workflow: Workflow,
  definitions: NodeDefinitionMap,
  numbers: CardNumbers,
): readonly ApiPromptDiagnostic[] {
  return toApiPrompt(workflow, definitions, numbers).diagnostics;
}

interface ResultLook {
  readonly scopes: LookupScopes;
  readonly names: CardNumbers;
  readonly shown: CardNumbers;
  readonly links: readonly Record<string, unknown>[];
}

export function editResultPart(
  outcomes: readonly EditOutcome[],
  problems: readonly ApiPromptDiagnostic[],
  look: ResultLook,
): ResultPart {
  const failed = outcomes.filter((outcome) => !outcome.ok);
  const applied = outcomes.filter((outcome) => outcome.ok);
  const shifts = screenShifts(look.names, look.shown);
  return {
    head: {
      applied: applied.length,
      failed: failed.length,
      note: 'Applied to the proposal only. The user reviews it and confirms.',
      ...(problems.length === 0
        ? { problems: 'none' }
        : {
            problems: problems
              .slice(0, MAX_PROBLEMS)
              .map((problem) => problemOf(problem, look.names)),
          }),
      ...(problems.length > MAX_PROBLEMS ? { moreProblems: problems.length - MAX_PROBLEMS } : {}),
      ...(look.scopes.flow && look.links.length > 0
        ? { linksNow: look.links.slice(0, MAX_LINKS) }
        : {}),
      ...(shifts.length > 0 ? { onScreen: shifts } : {}),
    },
    listKey: 'operations',
    items: [...failed, ...applied].map((outcome) => outcomeOf(outcome, look)),
  };
}

export function classesForEdit(draft: EditDraft, operations: readonly ParsedOperation[]): string[] {
  const added = new Map<string, string>();
  const names = operations.flatMap(({ operation }): readonly string[] => {
    if (operation === null) return [];
    const { action, ref, classType, node } = operation;
    if (action === 'addNode' && ref !== undefined && classType !== undefined) {
      added.set(ref, classType);
    }
    if (!operation.hasValue || node === undefined) return [];
    const fresh = added.get(node);
    return fresh === undefined ? classOfRef(draft, node) : [fresh];
  });
  return [...new Set(names)];
}

function outcomeOf(
  outcome: EditOutcome,
  { scopes, names }: Pick<ResultLook, 'scopes' | 'names'>,
): Record<string, unknown> {
  const base = { op: outcome.index, action: outcome.action };
  if (!outcome.ok) {
    return {
      ...base,
      error: outcome.error,
      detail: outcome.detail,
      similar: shownNames(outcome.candidates, scopes),
    };
  }
  return {
    ...base,
    ok: true,
    node: outcome.node === undefined ? undefined : nameOfRef(names, outcome.node),
    group: outcome.group,
    ...(outcome.value === undefined ? {} : { value: headOf(outcome.value) }),
    ...(outcome.leftAppInputs === true ? { note: 'The input left the app inputs.' } : {}),
  };
}

function shownNames(
  candidates: EditCandidates | undefined,
  scopes: LookupScopes,
): readonly string[] | undefined {
  if (candidates === undefined || candidates.names.length === 0) return undefined;
  const allowed = {
    definition: scopes.definitions,
    model: scopes.models,
    other: false,
  }[candidates.kind];
  return allowed ? candidates.names : undefined;
}

function problemOf(
  { code, nodeId, classType, message }: ApiPromptDiagnostic,
  names: CardNumbers,
): string {
  const text = code === 'broken-node' ? code : message;
  if (nodeId.length === 0) return text;
  return `${nameOfRef(names, nodeId)}, ${classType}: ${text}`;
}

function nameOfRef(names: CardNumbers, ref: string): string {
  return sentNameOf(names, parseNodeRef(ref) ?? 0);
}

function headOf(value: unknown): unknown {
  return typeof value === 'string' && value.length > VALUE_HEAD
    ? `${value.slice(0, VALUE_HEAD)}…`
    : value;
}
