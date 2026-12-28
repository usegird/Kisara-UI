import { CircleAlert, Loader2, RefreshCw, SendHorizontal, Square, Unplug } from 'lucide-react';

import { TOUR_RUN } from '@/components/ui/tour-anchors';
import { useComfyTarget } from '@/hooks/comfy/use-comfy-target';
import { useActiveProposal } from '@/hooks/flow/use-proposal';
import { useStartRepeatRun } from '@/hooks/run/use-repeat-run';
import { useRunReport } from '@/hooks/run/use-run-report';
import { useRunWorkflow } from '@/hooks/run/use-run-workflow';
import { t } from '@/i18n';
import { guardPress } from '@/lib/press-guard';
import { useComfyConnectDialogStore } from '@/store/use-comfy-connect-dialog-store';
import { useConnectionStore } from '@/store/use-connection-store';
import { useExecutionStore } from '@/store/use-execution-store';
import { useGraphStore } from '@/store/use-graph-store';
import { useRepeatStore } from '@/store/use-repeat-store';
import { useSidePanelStore } from '@/store/use-side-panel-store';
import { useTabsStore } from '@/store/use-tabs-store';

export interface ControlPanelProps {
  readonly connected: boolean;
  readonly handle?: React.ReactNode;
}

function blockedReason(
  hasWorkflow: boolean,
  locked: boolean,
  connected: boolean,
  busy: boolean,
): string | null {
  if (!hasWorkflow) return t('run.control.blocked.noWorkflow');
  if (locked) return t('proposal.lockedRun');
  if (!connected) return t('run.control.blocked.notConnected');
  return busy ? t('run.control.blocked.sending') : null;
}

export function ControlPanel({ connected, handle }: ControlPanelProps): React.ReactElement {
  const baseUrl = useComfyTarget();
  const { run, busy } = useRunWorkflow();
  const hasWorkflow = useGraphStore((state) => state.workflow !== null);
  const locked = useActiveProposal() !== undefined;

  const status = useExecutionStore((state) => state.status);
  const errors = useRunReport().errors;
  const showReport = useSidePanelStore((state) => state.setTab);

  const running = status === 'running' || status === 'queued';

  const startRepeat = useStartRepeatRun();
  const activeTabId = useTabsStore((state) => state.activeId);
  const repeating = useRepeatStore((state) => state.jobs.some((job) => job.tabId === activeTabId));
  const stopRepeat = useRepeatStore((state) => state.stop);

  const blocked = blockedReason(hasWorkflow, locked, connected, busy);
  const runBlocked = connected ? blocked : null;
  const label = runLabelOf(connected, running);

  return (
    <div className="bg-card flex items-center gap-1.5 rounded-md border-2 px-1.5 py-1 text-2xs shadow-lg">
      {handle}

      <div className="flex items-stretch rounded-md">
        <button
          type="button"
          className="hover:bg-accent inline-flex items-center justify-center gap-1.5
            whitespace-nowrap rounded-l-md py-1 pr-1.5 pl-2 disabled:opacity-50"
          disabled={runBlocked !== null}
          data-tour={TOUR_RUN}
          title={
            connected
              ? (blocked ?? (running ? t('run.control.enqueueHint') : t('run.control.runHint')))
              : t('comfy.bar.openConnectTitle')
          }
          onClick={guardPress('run', () => {
            if (useConnectionStore.of(baseUrl).getState().status === 'connected') void run();
            else useComfyConnectDialogStore.getState().open();
          })}
        >
          {busy ? (
            <Loader2 className="size-3.5 motion-safe:animate-spin" aria-hidden />
          ) : connected ? (
            <SendHorizontal className="size-3.5" aria-hidden />
          ) : (
            <Unplug className="text-destructive size-3.5" aria-hidden />
          )}
          <span className="grid text-sm">
            <span className="invisible col-start-1 row-start-1" aria-hidden>
              {t('run.control.queue')}
            </span>
            <span className="col-start-1 row-start-1">{label}</span>
          </span>
        </button>

        {repeating ? (
          <button
            type="button"
            className="group/repeat border-border hover:bg-accent text-primary inline-flex
              items-center rounded-r-md border-l pr-[5px] pl-2"
            aria-label={t('run.control.repeatStop')}
            title={t('queue.repeat.stopHint')}
            onClick={() => stopRepeat(activeTabId)}
          >
            <RefreshCw
              className="size-3.5 group-hover/repeat:hidden motion-safe:animate-[spin_2s_linear_infinite]"
              aria-hidden
            />
            <Square className="hidden size-3.5 group-hover/repeat:block" aria-hidden />
          </button>
        ) : (
          <button
            type="button"
            className="border-border hover:bg-accent inline-flex items-center
              rounded-r-md border-l pr-[5px] pl-2 disabled:opacity-50"
            disabled={blocked !== null}
            aria-label={t('run.control.repeat')}
            title={blocked ?? t('run.control.repeatHint')}
            onClick={guardPress('run-repeat', () => startRepeat(activeTabId))}
          >
            <RefreshCw className="size-3.5" aria-hidden />
          </button>
        )}
      </div>

      {errors === 0 ? null : (
        <button
          type="button"
          className="text-destructive hover:bg-destructive/10 inline-flex shrink-0 items-center
            rounded-md p-1"
          aria-label={t('run.control.errors', { count: errors })}
          title={t('run.control.errorsHint')}
          onClick={() => showReport('report')}
        >
          <CircleAlert className="size-3.5" aria-hidden />
        </button>
      )}
    </div>
  );
}

function runLabelOf(connected: boolean, running: boolean): string {
  if (!connected) return t('comfy.connection.connect');
  return running ? t('run.control.queue') : t('run.control.run');
}
