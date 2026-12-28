import { ChevronRight, ListChecks } from 'lucide-react';

import type { RoundCall, RoundReport, RoundReportLine } from '@/chat/round-types';
import { LOOK_UP_TOOL } from '@/chat/workflow-chat-tools';
import { LOOKUP_SCOPES } from '@/graph/workflow-edit/scopes';
import { t } from '@/i18n';
import { revealNodeRef } from '@/store/chat/pane-reveal';

export interface RoundCardProps {
  readonly calls: readonly RoundCall[];
  readonly streaming: boolean;
}

export function RoundCard({ calls, streaming }: RoundCardProps): React.ReactElement {
  return (
    <ul className="flex flex-col gap-1">
      {calls.map((call) => (
        <li key={call.id}>
          <CallCard call={call} streaming={streaming} />
        </li>
      ))}
    </ul>
  );
}

function CallCard({
  call,
  streaming,
}: {
  readonly call: RoundCall;
  readonly streaming: boolean;
}): React.ReactElement {
  const { report } = call;
  const lookup = call.name === LOOK_UP_TOOL;
  if (report === undefined) {
    const text = t(
      streaming && call.result === null ? 'workflowChat.running' : 'workflowChat.notRun',
    );
    return lookup ? (
      <p className="text-muted-foreground px-1 text-xs">{text}</p>
    ) : (
      <p className="text-muted-foreground flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs">
        <ListChecks className="size-3.5 shrink-0" aria-hidden />
        {text}
      </p>
    );
  }
  if (lookup) return <LookupLine report={report} />;
  const failed = report.lines.filter((line) => !line.ok).length;
  return (
    <details open className="group/call rounded-md border px-2 py-1 text-xs">
      <summary className="flex cursor-pointer list-none items-center gap-1.5">
        <ListChecks className="size-3.5 shrink-0" aria-hidden />
        <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{report.title}</span>
        <ChevronRight
          className="size-3.5 shrink-0 transition-transform group-open/call:rotate-90"
          aria-hidden
        />
      </summary>
      <ReportLines lines={report.lines} />
      {failed === 0 ? null : (
        <p className="text-destructive mt-1">{t('workflowChat.failedCount', { count: failed })}</p>
      )}
      <p className="text-muted-foreground mt-1">{notesOf(report).join(' · ')}</p>
    </details>
  );
}

function LookupLine({ report }: { readonly report: RoundReport }): React.ReactElement {
  const refused = report.lines.filter((line) => !line.ok).map((line) => line.text);
  const denied = deniedText(report);
  const problems = [...refused, ...(denied === null ? [] : [denied])];
  return (
    <details className="text-muted-foreground max-w-full px-1 text-xs">
      <summary className="cursor-pointer [overflow-wrap:anywhere] select-none">
        {report.title}
        {problems.length === 0 ? null : (
          <span className="text-destructive ml-2">{problems.join(' · ')}</span>
        )}
      </summary>
      <div className="mt-1 border-l-2 pl-2">
        <ReportLines lines={report.lines} />
        <p className="mt-1">{notesOf(report).join(' · ')}</p>
      </div>
    </details>
  );
}

function ReportLines({
  lines,
}: {
  readonly lines: readonly RoundReportLine[];
}): React.ReactElement {
  return (
    <ul className="mt-1 flex flex-col gap-0.5">
      {lines.map((line, at) => (
        <li key={`${String(at)}:${line.text}`}>
          <ReportLine line={line} />
        </li>
      ))}
    </ul>
  );
}

function ReportLine({ line }: { readonly line: RoundReportLine }): React.ReactElement {
  const { node, ok, text } = line;
  if (!ok) return <span className="text-destructive [overflow-wrap:anywhere]">{text}</span>;
  if (node === undefined) return <span className="[overflow-wrap:anywhere]">{text}</span>;
  return (
    <button
      type="button"
      className="hover:bg-muted rounded px-1 text-left underline decoration-dotted
        underline-offset-2 [overflow-wrap:anywhere]"
      title={t('workflowChat.showNode')}
      onClick={() => revealNodeRef(node)}
    >
      {text}
    </button>
  );
}

function notesOf(report: RoundReport): string[] {
  const notes = [t('workflowChat.amount', { count: report.tokens })];
  if (report.omitted > 0) notes.push(t('workflowChat.omitted', { count: report.omitted }));
  return notes;
}

function deniedText(report: RoundReport): string | null {
  const denied = LOOKUP_SCOPES.filter((scope) => report.denied.includes(scope));
  if (denied.length === 0) return null;
  const names = denied.map((scope) => t(`workflowChat.scopes.${scope}`)).join(', ');
  return t('workflowChat.denied', { scopes: names });
}
