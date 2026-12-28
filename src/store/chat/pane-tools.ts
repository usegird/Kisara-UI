import type { RoundCall } from '@/chat/round-types';
import { estimateText } from '@/chat/tokens';
import { CREATE_WORKFLOW_TOOL, EDIT_WORKFLOW_TOOL, LOOK_UP_TOOL } from '@/chat/workflow-chat-tools';
import type { NodeDefinitionMap } from '@/graph/types';
import type { CardNumbers } from '@/graph/workflow-edit/card-numbers';
import { applyOperations, arrangeDraft, createEmptyDraft } from '@/graph/workflow-edit/edit-apply';
import { MAX_OPERATIONS, parseWorkflowEdit } from '@/graph/workflow-edit/edit-parse';
import { classesForEdit, draftProblems, editResultPart } from '@/graph/workflow-edit/edit-result';
import type { EditDraft, EditOutcome } from '@/graph/workflow-edit/edit-types';
import { answerLookup, classesForLookup, searchCountOf } from '@/graph/workflow-edit/lookup';
import { detailedCountOf } from '@/graph/workflow-edit/lookup-definition';
import { parseLookup, type LookupRequest } from '@/graph/workflow-edit/lookup-parse';
import { changedLinks } from '@/graph/workflow-edit/lookup-workflow';
import { packPart, type ResultPart, type ResultRoom } from '@/graph/workflow-edit/result-pack';
import { LOOKUP_SCOPES, type LookupScope, type LookupScopes } from '@/graph/workflow-edit/scopes';
import { sentNamesOf } from '@/graph/workflow-edit/sent-names';
import {
  currentDraft,
  otherTabsOf,
  proposalNoteOf,
  shownNumbersOf,
} from '@/store/chat/pane-lookup';
import { ensureClassOptions } from '@/store/chat/pane-options';
import { editReportOf, lookupReportOf } from '@/store/chat/pane-reports';
import { editsTab, scopesOfTab, useChatPaneStore } from '@/store/use-chat-pane-store';
import { useDefinitionsStore } from '@/store/use-definitions-store';
import { comfyUrlOfTabId, useTabsStore } from '@/store/use-tabs-store';
import { useWorkflowProposalStore } from '@/store/use-workflow-proposal-store';

const MAX_RESULT_TOKENS = 4000;

interface RoundRun {
  readonly tabId: string;
  readonly cards: CardNumbers;
  readonly remaining: number;
  readonly room: number | null;
  readonly signal: AbortSignal;
}

interface RunContext {
  readonly tabId: string;
  cards: CardNumbers;
  readonly definitions: NodeDefinitionMap;
  readonly scopes: LookupScopes;
  readonly seen: Set<string>;
}

interface RawResult {
  readonly parts: readonly ResultPart[];
  readonly extra?: Readonly<Record<string, unknown>> | undefined;
  readonly startsOver?: true | undefined;
  readonly report: (sent: { tokens: number; omitted: number }) => RoundCall['report'];
  readonly brief: RoundCall['brief'];
}

export function isWritingCall(call: RoundCall): boolean {
  return call.name === EDIT_WORKFLOW_TOOL || call.name === CREATE_WORKFLOW_TOOL;
}

export async function runRoundCalls(
  calls: readonly RoundCall[],
  run: RoundRun,
): Promise<RoundCall[]> {
  const url = comfyUrlOfTabId(run.tabId);
  const scopes = scopesOfTab(useChatPaneStore.getState(), run.tabId);
  await ensureClassOptions(url, classesOf(calls, run, url), run.signal);
  if (run.signal.aborted) return [];
  const { definitions } = useDefinitionsStore.of(url).getState();
  const { tabId, cards } = run;
  const context: RunContext = { tabId, cards, definitions, scopes, seen: new Set() };
  const note = scopes.flow ? undefined : proposalNoteOf(run.tabId);
  const raws = calls.map((call) => rawResultOf(call, context));
  const room: ResultRoom = { left: Math.min(MAX_RESULT_TOKENS, run.room ?? MAX_RESULT_TOKENS) };
  const granted = LOOKUP_SCOPES.filter((scope) => scopes[scope]);
  const order = [...calls.keys()].sort((a, b) => rankOf(calls[a]) - rankOf(calls[b]) || a - b);
  const done = new Map<number, RoundCall>();
  for (const index of order) {
    const call = calls[index];
    const raw = raws[index];
    if (call === undefined || raw === undefined) continue;
    const ending = {
      ...(note === undefined ? {} : { proposal: note }),
      roundTripsLeft: run.remaining,
    };
    const last = index === calls.length - 1 ? ending : {};
    done.set(index, { ...packedCall(call, raw, room, last), scopes: granted });
  }
  return calls.flatMap((_, index) => done.get(index) ?? []);
}

function rankOf(call: RoundCall | undefined): number {
  return call !== undefined && isWritingCall(call) ? 0 : 1;
}

function packedCall(
  call: RoundCall,
  raw: RawResult,
  room: ResultRoom,
  last: Readonly<Record<string, unknown>>,
): RoundCall {
  const packed = raw.parts.map((part) => packPart(part, room, estimateText));
  const bodies = packed.map((part) => part.body);
  const omitted = packed.reduce((sum, part) => sum + part.omitted, 0);
  const body = isWritingCall(call) ? (bodies[0] ?? {}) : { results: bodies };
  const result = JSON.stringify({ ...body, ...raw.extra, ...last });
  const report = raw.report({ tokens: Math.round(estimateText(result)), omitted });
  const { brief, startsOver } = raw;
  return { ...call, result, report, brief, ...(startsOver ? { startsOver } : {}) };
}

function classesOf(
  calls: readonly RoundCall[],
  { tabId, cards }: Pick<RoundRun, 'tabId' | 'cards'>,
  url: string,
): string[] {
  const { definitions } = useDefinitionsStore.of(url).getState();
  const draft = currentDraft(tabId, cards);
  const names = calls.flatMap((call) => {
    if (!isWritingCall(call)) {
      const requests = parseLookup(call.arguments)?.requests ?? [];
      return classesForLookup(definitions, requests);
    }
    const parsed = parseWorkflowEdit(call.arguments);
    return parsed === null ? [] : classesForEdit(draft ?? createEmptyDraft(), parsed.operations);
  });
  return [...new Set(names)];
}

function rawResultOf(call: RoundCall, context: RunContext): RawResult {
  if (useTabsStore.getState().readTab(context.tabId) === null) return refused(call, 'tab_closed');
  if (isWritingCall(call)) {
    const allowed = editsTab(useChatPaneStore.getState(), context.tabId);
    return allowed ? editResult(call, context) : refused(call, 'not_permitted: edit tools');
  }
  if (call.name === LOOK_UP_TOOL) return lookupResult(call, context);
  return refused(call, 'unknown_tool');
}

function lookupResult(call: RoundCall, context: RunContext): RawResult {
  const parsed = parseLookup(call.arguments);
  if (parsed === null) return refused(call, 'unreadable_arguments');
  const draft = currentDraft(context.tabId, context.cards);
  const numbers = shownNumbersOf(context.tabId);
  const lookup = {
    ...context,
    draft: draft ?? createEmptyDraft(),
    otherTabs: otherTabsOf(context.tabId),
    connected: context.definitions.size > 0,
    detailed: detailedCountOf(searchCountOf(parsed.requests)),
  };
  const answers = parsed.requests.map((request) => answerLookup(lookup, request));
  const denied = [...new Set(answers.flatMap(({ denied: scope }) => scope ?? []))];
  const { dropped } = parsed;
  return {
    parts: answers.map((answer) => answer.part),
    extra: {
      ...(draft === null ? { note: 'No workflow is open.' } : {}),
      ...(dropped > 0 ? { requestsNotRun: dropped } : {}),
    },
    report: (sent) =>
      lookupReportOf(parsed.requests, denied, sent, { numbers, draft: lookup.draft }),
    brief: { arguments: lookupBrief(parsed.requests), result: LOOKED_UP },
  };
}

const LOOKED_UP = 'Looked up earlier. The content is left out.';

function lookupBrief(requests: readonly LookupRequest[]): string {
  return JSON.stringify({ requests: requests.map(({ kind }) => ({ kind })) });
}

function editResult(call: RoundCall, context: RunContext): RawResult {
  const { tabId, cards, definitions, scopes } = context;
  const parsed = parseWorkflowEdit(call.arguments);
  if (parsed === null) return refused(call, 'unreadable_arguments');
  if (parsed.operations.length > MAX_OPERATIONS) {
    return refused(call, `too_many_operations: at most ${String(MAX_OPERATIONS)}, split the call`);
  }
  if (definitions.size === 0) return refused(call, 'not_connected_to_comfyui');
  const creates = call.name === CREATE_WORKFLOW_TOOL;
  const start = creates ? createEmptyDraft() : currentDraft(tabId, cards);
  if (start === null) return refused(call, 'no_open_workflow: use create_workflow');
  const applied = applyOperations(start, parsed.operations, definitions);
  const draft = creates ? arrangeDraft(applied.draft) : applied.draft;
  if (creates || applied.outcomes.some((outcome) => outcome.ok)) {
    putDraft(tabId, draft, creates ? parsed.name : null);
  }
  if (creates) context.cards = draft.cards;
  const shown = shownNumbersOf(tabId);
  const names = sentNamesOf(draft);
  const problems = draftProblems(draft.workflow, definitions, names);
  const links = creates ? [] : changedLinks(start.workflow, draft);
  return {
    parts: [editResultPart(applied.outcomes, problems, { scopes, names, shown, links })],
    report: (sent) => editReportOf(parsed.title, applied.outcomes, sent, { numbers: shown }),
    ...(creates ? { startsOver: true } : {}),
    brief: {
      arguments: JSON.stringify({ title: parsed.title, operations: [] }),
      result: editBrief(applied.outcomes),
    },
  };
}

function editBrief(outcomes: readonly EditOutcome[]): string {
  const applied = outcomes.filter((outcome) => outcome.ok).length;
  const failed = outcomes.length - applied;
  return `Applied ${String(applied)}, failed ${String(failed)}. The operations are left out.`;
}

function putDraft(tabId: string, draft: EditDraft, newName: string | null): void {
  const store = useWorkflowProposalStore.getState();
  const current = store.proposals[tabId];
  if (current !== undefined) {
    store.put(tabId, { ...current, draft, newName: newName ?? current.newName });
    return;
  }
  const tab = useTabsStore.getState().readTab(tabId);
  store.put(tabId, {
    base: tab?.workflow ?? null,
    baseValues: tab?.appValues ?? new Map(),
    draft,
    newName,
  });
}

function refused(call: RoundCall, error: string): RawResult {
  const denied: readonly LookupScope[] = [];
  return {
    parts: [{ head: { error }, listKey: 'operations', items: [] }],
    report: (sent) =>
      isWritingCall(call)
        ? editReportOf('', [], sent, { refused: error })
        : lookupReportOf([], denied, sent, { refused: error }),
    brief: { arguments: '{}', result: error },
  };
}
