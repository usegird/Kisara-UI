import type { RoundReport, RoundReportLine } from '@/chat/round-types';
import { cardOfRef, type CardNumbers } from '@/graph/workflow-edit/card-numbers';
import type { EditDraft, EditErrorCode, EditOutcome } from '@/graph/workflow-edit/edit-types';
import type { LookupRequest } from '@/graph/workflow-edit/lookup-parse';
import { nodeRefOf } from '@/graph/workflow-edit/node-ref';
import type { LookupScope } from '@/graph/workflow-edit/scopes';
import { nodeIdOfName } from '@/graph/workflow-edit/sent-names';
import { t, type MessageKey } from '@/i18n';

interface SentAmount {
  readonly tokens: number;
  readonly omitted: number;
}

interface ReportExtra {
  readonly refused?: string | undefined;
  readonly numbers?: CardNumbers | undefined;
  readonly draft?: EditDraft | undefined;
}

const NO_NUMBERS: CardNumbers = new Map();

export function editReportOf(
  title: string,
  outcomes: readonly EditOutcome[],
  sent: SentAmount,
  { refused, numbers = NO_NUMBERS }: ReportExtra,
): RoundReport {
  const lines =
    refused === undefined
      ? outcomes.map((outcome) => outcomeLine(outcome, numbers))
      : [refusedLine(refused)];
  return {
    title: title.length > 0 ? title : t('workflowChat.edit.untitled'),
    lines,
    denied: [],
    ...sent,
  };
}

export function lookupReportOf(
  requests: readonly LookupRequest[],
  denied: readonly LookupScope[],
  sent: SentAmount,
  { refused, numbers = NO_NUMBERS, draft }: ReportExtra,
): RoundReport {
  const cardOf = (ref: string): string => {
    const id = draft === undefined ? null : nodeIdOfName(draft, ref);
    return cardTextOf(id === null ? '' : nodeRefOf(id), numbers);
  };
  return {
    title: t('workflowChat.lookup.title', { count: requests.length }),
    lines:
      refused === undefined
        ? requests.map((request) => requestLine(request, cardOf))
        : [refusedLine(refused)],
    denied,
    ...sent,
  };
}

function refusedLine(reason: string): RoundReportLine {
  return { text: t('workflowChat.refused', { reason }), ok: false };
}

function requestLine(request: LookupRequest, cardOf: (ref: string) => string): RoundReportLine {
  switch (request.kind) {
    case 'tabs':
      return { ok: true, text: t('workflowChat.lookup.tabs') };
    case 'workflow':
      if (request.tab.length > 0) return { ok: true, text: t('workflowChat.lookup.otherTab') };
      return {
        ok: true,
        text:
          request.nodes.length === 0
            ? t('workflowChat.lookup.workflow')
            : t('workflowChat.lookup.nodes', {
                nodes: request.nodes.map(cardOf).join(', '),
              }),
      };
    case 'search': {
      const words = [request.query, request.inputType, request.outputType];
      const query = words.filter((word) => word.length > 0).join(' / ');
      return { ok: true, text: t('workflowChat.lookup.search', { query }) };
    }
    case 'definition':
      return { ok: true, text: t('workflowChat.lookup.definition', { name: request.classType }) };
    case 'unreadable':
      return { ok: false, text: t('workflowChat.lookup.unreadable') };
  }
}

function outcomeLine(outcome: EditOutcome, numbers: CardNumbers): RoundReportLine {
  const action = t(`workflowChat.action.${outcome.action}` as MessageKey);
  const node = outcome.node;
  if (outcome.ok) {
    const text =
      node === undefined
        ? action
        : t('workflowChat.applied', { action, node: cardTextOf(node, numbers) });
    return { ok: true, text, node };
  }
  const reason = t(errorKey(outcome.error));
  const shown = outcome.error === 'unknown_node' ? undefined : outcome.detail;
  const detail = shown === undefined ? '' : ` (${shown})`;
  return { ok: false, text: t('workflowChat.failed', { action, reason: reason + detail }), node };
}

function cardTextOf(ref: string, numbers: CardNumbers): string {
  return cardOfRef(numbers, ref) ?? t('workflowChat.unknownNode');
}

function errorKey(code: EditErrorCode): MessageKey {
  return `workflowChat.error.${code}`;
}
