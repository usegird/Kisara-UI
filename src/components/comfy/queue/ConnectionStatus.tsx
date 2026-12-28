import { cva } from 'class-variance-authority';

import { useComfyTarget } from '@/hooks/comfy/use-comfy-target';
import { t } from '@/i18n';
import { formatComfyFailure } from '@/queue/comfy-failure-text';
import {
  connectionStatusView,
  type ConnectionStatusView,
  type ConnectionTone,
} from '@/queue/connection-status';
import { useConnectionStore } from '@/store/use-connection-store';
import { useDefinitionsStore } from '@/store/use-definitions-store';

const dot = cva('size-2 shrink-0 rounded-full', {
  variants: {
    tone: {
      off: 'bg-muted-foreground/40',
      busy: 'bg-slot-conditioning motion-safe:animate-pulse',
      ok: 'bg-slot-image',
      warn: 'bg-slot-conditioning',
      error: 'bg-destructive',
    } satisfies Record<ConnectionTone, string>,
  },
  defaultVariants: { tone: 'off' },
});

const label = cva('truncate', {
  variants: {
    linked: {
      true: 'decoration-muted-foreground/60 underline underline-offset-2',
      false: '',
    },
  },
  defaultVariants: { linked: false },
});

interface ConnectionSummary {
  readonly view: ConnectionStatusView;
  readonly title: string;
  readonly definitions: string;
}

function useConnectionSummary(): ConnectionSummary {
  const baseUrl = useComfyTarget();
  const status = useConnectionStore((state) => state.status);
  const socketStatus = useConnectionStore((state) => state.socketStatus);
  const socketRetry = useConnectionStore((state) => state.socketRetry);
  const socketTimeout = useConnectionStore((state) => state.socketTimeout);

  const definitionsStatus = useDefinitionsStore((state) => state.status);
  const definitionCount = useDefinitionsStore((state) => state.definitions.size);
  const definitionsSource = useDefinitionsStore((state) => state.source);
  const definitionsError = useDefinitionsStore((state) => state.error);

  const view = connectionStatusView(status, socketStatus, socketRetry, socketTimeout);
  const failure =
    definitionsError === null
      ? null
      : t('comfy.status.definitionsFailed', { error: formatComfyFailure(definitionsError) });
  const held =
    definitionsStatus === 'ready'
      ? t(
          definitionsSource === 'cache'
            ? 'comfy.status.definitionsCached'
            : 'comfy.status.definitionsFetched',
          { count: definitionCount },
        )
      : t(
          definitionsStatus === 'loading'
            ? 'comfy.status.definitionsLoading'
            : 'comfy.status.definitionsMissing',
        );
  const definitions = failure ?? held;
  const title = [
    baseUrl.length > 0 ? baseUrl : t('comfy.status.noTarget'),
    view.label,
    view.detail,
    failure,
    held,
  ]
    .filter((line): line is string => line !== null && line.length > 0)
    .join('\n');

  return { view, title, definitions };
}

export interface ConnectionStatusProps {
  readonly compact?: boolean | undefined;
  readonly linked?: boolean | undefined;
}

export function ConnectionStatus({
  compact = false,
  linked = false,
}: ConnectionStatusProps): React.ReactElement {
  const { view, title, definitions } = useConnectionSummary();

  return (
    <span className="text-muted-foreground flex min-w-0 items-center gap-1.5 text-xs" title={title}>
      <span aria-hidden className={dot({ tone: view.tone })} />
      <span className={label({ linked })}>{view.label}</span>
      {compact || view.detail === null ? null : (
        <span className="hidden sm:inline">
          {t('comfy.status.detail', { detail: view.detail })}
        </span>
      )}
      {compact ? null : <span className="hidden md:inline">/ {definitions}</span>}
    </span>
  );
}
