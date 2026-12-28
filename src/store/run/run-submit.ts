import { applyAppValues, placeAppValues, withSavedAppValues } from '@/graph/app-input-values';
import { withFilenameTokens } from '@/graph/filename-tokens';
import {
  planMissingBypass,
  unrunnableNodesOf,
  type MissingBypassPlan,
  type PromptNodeRef,
  type UnrunnableNodes,
} from '@/graph/missing-node-bypass';
import { cardLabels } from '@/graph/rows';
import { toApiPrompt, type ApiPrompt } from '@/graph/to-api-prompt';
import type { NodeDefinitionMap, Workflow } from '@/graph/types';
import { t } from '@/i18n';
import { messageOf } from '@/lib/fault';
import type { RequestFailure } from '@/port/connection';
import { comfyFailureOf, formatComfyFailure } from '@/queue/comfy-failure-text';
import type { ExecutionError } from '@/queue/execution-state';
import type { SubmitFailure, SubmittedRun } from '@/queue/task-log';
import { comfyPort } from '@/store/ports/comfy-port';
import { isComfyReachable } from '@/store/ports/network-consent';
import { useAppValuesStore, type AppValues } from '@/store/use-app-values-store';
import { useConnectionStore } from '@/store/use-connection-store';
import { useDefinitionsStore } from '@/store/use-definitions-store';
import { useExecutionStore } from '@/store/use-execution-store';
import { useGraphStore } from '@/store/use-graph-store';
import { useMissingBypassStore } from '@/store/use-missing-bypass-store';
import { useRunHistoryStore } from '@/store/use-run-history-store';
import { useRunReportStore } from '@/store/use-run-report-store';
import { useSettingsStore } from '@/store/use-settings-store';
import { activeSession, comfyUrlOfTabId, useTabsStore } from '@/store/use-tabs-store';
import { useTaskLogStore } from '@/store/use-task-log-store';

const HTTP_FORBIDDEN = 403;

export interface RunSource {
  readonly tabId: string;
  readonly baseUrl: string;
  readonly workflow: Workflow;
  readonly appValues: AppValues;
  readonly name: string;
  readonly session: string | undefined;
  readonly advance: (definitions: NodeDefinitionMap) => void;
  readonly confirmBypass?: ((plan: MissingBypassPlan) => Promise<boolean>) | undefined;
}

export function activeRunSource(): RunSource | null {
  const graph = useGraphStore.getState();
  if (!graph.workflow) return null;
  const tabId = useTabsStore.getState().activeId;
  return {
    tabId,
    baseUrl: comfyUrlOfTabId(tabId),
    workflow: graph.workflow,
    appValues: useAppValuesStore.getState().values,
    name: graph.name,
    session: activeSession(useTabsStore.getState()) ?? undefined,
    advance: (definitions) => useGraphStore.getState().advanceSeeds(definitions),
    confirmBypass: async (plan) => {
      if (!(await useMissingBypassStore.getState().ask(plan))) return false;
      if (useTabsStore.getState().activeId !== tabId) return false;
      const ids = [...plan.missing, ...plan.convertible, ...plan.dependents].map((node) => node.id);
      useGraphStore.getState().bypassPromptNodes(ids);
      return true;
    },
  };
}

export function tabRunSource(tabId: string): RunSource | null {
  const snapshot = useTabsStore.getState().readTab(tabId);
  if (!snapshot?.workflow) return null;
  return {
    tabId,
    baseUrl: comfyUrlOfTabId(tabId),
    workflow: snapshot.workflow,
    appValues: snapshot.appValues,
    name: snapshot.name,
    session: useTabsStore.getState().tabs.find((tab) => tab.id === tabId)?.runSession,
    advance: (definitions) => useTabsStore.getState().advanceTabSeeds(tabId, definitions),
  };
}

export async function submitRun(source: RunSource): Promise<string | null> {
  const execution = useExecutionStore.of(source.baseUrl);
  const definitions = useDefinitionsStore.of(source.baseUrl).getState().definitions;
  const { fail, clearForSubmit } = execution.getState();
  const { workflow } = source;

  const busyNow = ['running', 'queued'].includes(execution.getState().status);
  if (!busyNow) clearForSubmit(source.tabId);

  let submitted: SubmittedRun = {
    name: source.name,
    labels: Object.fromEntries(
      [...cardLabels(workflow, definitions)].map(([id, label]) => [String(id), label]),
    ),
    notes: [],
  };
  const outcome: SubmitOutcome = {
    fail: (error) => {
      if (!busyNow) fail(error);
    },
    log: (failure, sent) => {
      useTaskLogStore
        .of(source.baseUrl)
        .getState()
        .recordRejected({ ...submitted, failure, prompt: sent, at: Date.now() });
    },
  };

  if (!isComfyReachable(source.baseUrl)) {
    return rejectBeforeSend(outcome, t('api.comfyUnreachable'));
  }

  const converted = convertOrReject(outcome, source, definitions);
  if (converted === null) return null;
  const { prompt, diagnostics, values } = converted;
  const report = useRunReportStore.getState();
  report.begin(source.tabId, diagnostics);
  const unrunnable = unrunnableNodesOf(workflow, definitions, diagnostics);
  if (unrunnable.missing.length + unrunnable.convertible.length > 0) {
    return settleUnrunnable(source, outcome, unrunnable, definitions);
  }
  const noOutput = diagnostics.find((diagnostic) => diagnostic.code === 'no-output-node');
  if (noOutput !== undefined) return rejectBeforeSend(outcome, noOutput.message);
  submitted = {
    ...submitted,
    notes: diagnostics.map(({ nodeId, classType, message }) => ({ nodeId, classType, message })),
  };

  let withAppValues: ApiPrompt = prompt;

  try {
    withAppValues = withFilenameTokens(applyAppValues(prompt, values), workflow, new Date());
    return await sendRun(source, withAppValues, submitted);
  } catch (error) {
    reportSubmitError(outcome, source, error, withAppValues);
    return null;
  }
}

interface SubmitOutcome {
  readonly fail: (error: ExecutionError) => void;
  readonly log: (failure: SubmitFailure, sent: ApiPrompt | null) => void;
}

function rejectBeforeSend(outcome: SubmitOutcome, message: string): null {
  outcome.fail({ node: null, message });
  outcome.log({ reason: message, nodes: [] }, null);
  return null;
}

async function settleUnrunnable(
  source: RunSource,
  outcome: SubmitOutcome,
  unrunnable: UnrunnableNodes,
  definitions: NodeDefinitionMap,
): Promise<string | null> {
  const plan = planMissingBypass(source.workflow, definitions, unrunnable);
  if (!plan.runnable || source.confirmBypass === undefined) {
    return rejectBeforeSend(outcome, unrunnableReason(plan));
  }
  if (!(await source.confirmBypass(plan))) return null;
  const retry = activeRunSource();
  return retry === null ? null : submitRun({ ...retry, confirmBypass: undefined });
}

function unrunnableReason({ missing, convertible, runnable }: MissingBypassPlan): string {
  const lines: string[] = [];
  if (missing.length > 0) {
    const nodes = missing.map(formatNodeRef).join(', ');
    lines.push(t(runnable ? 'run.missingNodes.notSent' : 'run.missingNodes.blocked', { nodes }));
  }
  if (convertible.length > 0) {
    const nodes = convertible.map(formatNodeRef).join(', ');
    lines.push(t('run.missingNodes.needsConversion', { nodes }));
  }
  return lines.join('\n');
}

function formatNodeRef(node: PromptNodeRef): string {
  return `${node.classType} #${node.id}`;
}

function convertOrReject(
  outcome: SubmitOutcome,
  source: RunSource,
  definitions: NodeDefinitionMap,
): (ReturnType<typeof toApiPrompt> & { readonly values: AppValues }) | null {
  try {
    const placed = placeAppValues(source.workflow, source.appValues, definitions);
    return { ...toApiPrompt(placed.workflow, definitions), values: placed.values };
  } catch (error) {
    rejectBeforeSend(outcome, t('run.convertFailed', { message: messageOf(error) }));
    return null;
  }
}

async function sendRun(
  source: RunSource,
  prompt: ApiPrompt,
  submitted: SubmittedRun,
): Promise<string> {
  const { baseUrl } = source;
  const { clientId } = useSettingsStore.getState();
  const definitions = useDefinitionsStore.of(baseUrl).getState().definitions;
  const sentWorkflow = withSavedAppValues(source.workflow, source.appValues);
  const accepted = await comfyPort().run.submit(baseUrl, {
    prompt,
    clientId,
    workflow: sentWorkflow,
    session: source.session,
  });
  useRunHistoryStore.of(baseUrl).getState().rememberSent(accepted.promptId, sentWorkflow);
  const execution = useExecutionStore.of(baseUrl).getState();
  execution.start(accepted.promptId, Object.keys(prompt), source.tabId);
  useTaskLogStore.of(baseUrl).getState().recordSubmitted(accepted.promptId, submitted);
  source.advance(definitions);
  return accepted.promptId;
}

function reportSubmitError(
  outcome: SubmitOutcome,
  source: RunSource,
  error: unknown,
  sent: ApiPrompt,
): void {
  const { tabId } = source;
  const report = useRunReportStore.getState();
  const rejection = comfyPort().run.rejectionOf(error);
  const failure = rejection === null ? comfyPort().connection.failureOf(error) : null;
  if (rejection !== null) {
    const reason = rejection.reason ?? formatComfyFailure(rejection);
    report.reject(tabId, {
      reason,
      nodes: Object.fromEntries(rejection.nodeErrors.map((e) => [e.nodeId, e.messages])),
      inputs: Object.fromEntries(rejection.nodeErrors.map((e) => [e.nodeId, e.inputNames])),
    });
    outcome.fail({ node: rejection.nodeErrors[0]?.nodeId ?? null, message: reason });
    outcome.log({ reason, nodes: rejection.nodeErrors }, sent);
    return;
  }
  if (failure !== null) {
    if (failure.status === HTTP_FORBIDDEN) report.forbid(tabId);
    if (isUnanswered(failure)) recheckConnection(source.baseUrl);
    const message = formatComfyFailure(failure);
    outcome.fail({ node: null, message });
    outcome.log({ reason: message, nodes: [], forbidden: failure.status === HTTP_FORBIDDEN }, sent);
    return;
  }
  const message = comfyFailureOf(error) === null ? String(error) : formatComfyFailure(error);
  outcome.fail({ node: null, message });
  outcome.log({ reason: message, nodes: [] }, sent);
}

function isUnanswered(failure: RequestFailure): boolean {
  const answered = typeof failure.status === 'number';
  return !answered && (failure.kind === 'unreachable' || failure.kind === 'timeout');
}

function recheckConnection(baseUrl: string): void {
  void useConnectionStore.of(baseUrl).getState().probe(baseUrl);
}
