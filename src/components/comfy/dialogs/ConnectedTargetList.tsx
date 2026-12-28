import { Play } from 'lucide-react';

import { dialogButton } from '@/components/ui/dialog-button';
import { t } from '@/i18n';
import { formatComfyFailure } from '@/queue/comfy-failure-text';
import { targetKeyOf, useComfyTargetsStore } from '@/store/use-comfy-targets-store';
import { useConnectionStore } from '@/store/use-connection-store';
import { useDefinitionsStore } from '@/store/use-definitions-store';

export interface ConnectedTargetListProps {
  readonly shown: string;
  readonly onUse: (url: string) => void;
  readonly onDisconnect: (url: string) => void;
}

export function ConnectedTargetList({
  shown,
  onUse,
  onDisconnect,
}: ConnectedTargetListProps): React.ReactElement {
  const own = targetKeyOf(shown);
  const urls = useComfyTargetsStore((state) => state.urls);
  const rows = urls.includes(own) ? urls : [own, ...urls];
  return (
    <ul className="mt-2 hidden space-y-1 has-[li]:block">
      {rows.map((url) => (
        <ConnectedTargetRow
          key={url}
          url={url}
          own={url === own}
          onUse={onUse}
          onDisconnect={onDisconnect}
        />
      ))}
    </ul>
  );
}

function ConnectedTargetRow({
  url,
  own,
  onUse,
  onDisconnect,
}: {
  readonly url: string;
  readonly own: boolean;
  readonly onUse: (url: string) => void;
  readonly onDisconnect: (url: string) => void;
}): React.ReactElement | null {
  const connected = useConnectionStore.useOf(url, (state) => state.status === 'connected');
  if (!connected) return null;
  return (
    <li className="flex flex-wrap items-center gap-x-2" aria-current={own ? 'true' : undefined}>
      <div className="relative w-72 max-w-full pl-[calc(--spacing(2)+1px)] break-all">
        {own ? (
          <>
            <Play className="absolute top-1.5 -left-1 size-2 fill-current" aria-hidden />
            {url}
          </>
        ) : (
          <button
            type="button"
            className="rounded-sm text-left break-all hover:underline"
            title={t('comfy.connect.useTargetTitle', { url })}
            onClick={() => onUse(url)}
          >
            {url}
          </button>
        )}
      </div>
      <button
        type="button"
        className={dialogButton({ tone: 'secondary', className: 'hover:bg-accent' })}
        title={t('comfy.connect.disconnectTitle')}
        onClick={() => onDisconnect(url)}
      >
        {t('comfy.connect.disconnect')}
      </button>
      <ConnectedNotice url={url} />
    </li>
  );
}

function ConnectedNotice({ url }: { readonly url: string }): React.ReactElement {
  const ready = useDefinitionsStore.useOf(url, (state) => state.status === 'ready');
  const count = useDefinitionsStore.useOf(url, (state) => state.definitions.size);
  const error = useDefinitionsStore.useOf(url, (state) => state.error);
  return (
    <>
      <p
        role="status"
        className="flex items-center gap-1.5 text-xs"
        title={ready ? t('comfy.connect.connected', { count }) : undefined}
      >
        <span aria-hidden className="bg-slot-image size-2 shrink-0 rounded-full" />
        {t('comfy.connect.connectedPlain')}
      </p>
      {error === null ? null : (
        <p className="text-destructive basis-full pl-[calc(--spacing(2)+1px)] text-xs">
          {t('comfy.status.definitionsFailed', { error: formatComfyFailure(error) })}
        </p>
      )}
    </>
  );
}
