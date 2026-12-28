import { cva } from 'class-variance-authority';
import { Play } from 'lucide-react';

import { ConnectionStatus } from '@/components/comfy/queue/ConnectionStatus';
import { useComfyConnect } from '@/hooks/comfy/use-comfy-connection';
import { ComfyTargetContext, useComfyTarget } from '@/hooks/comfy/use-comfy-target';
import { t } from '@/i18n';
import { guardPress } from '@/lib/press-guard';
import { useComfyConnectDialogStore } from '@/store/use-comfy-connect-dialog-store';
import { targetKeyOf, useComfyTargetsStore } from '@/store/use-comfy-targets-store';
import { useConnectionStore } from '@/store/use-connection-store';

const mark = cva('size-2 shrink-0 fill-current', {
  variants: { own: { true: '', false: 'invisible' } },
});

export function ConnectionBar(): React.ReactElement {
  const own = targetKeyOf(useComfyTarget());
  const urls = useComfyTargetsStore((state) => state.urls);
  const { connect } = useComfyConnect();
  const onUse = guardPress('comfy-connect', (url: string) => void connect(url));
  const rows = urls.includes(own) ? urls : [own, ...urls];
  return (
    <ul className="flex max-w-(--control-max) flex-col gap-1">
      {rows.map((url) => (
        <TargetRow key={url} url={url} own={url === own} onUse={onUse} />
      ))}
    </ul>
  );
}

function TargetRow({
  url,
  own,
  onUse,
}: {
  readonly url: string;
  readonly own: boolean;
  readonly onUse: (url: string) => void;
}): React.ReactElement | null {
  const connected = useConnectionStore.useOf(url, (state) => state.status === 'connected');
  if (!own && !connected) return null;
  const label = url.length > 0 ? url : t('comfy.bar.noUrl');
  return (
    <li aria-current={own ? 'true' : undefined}>
      <ComfyTargetContext value={url}>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 px-1">
          <span className="flex min-w-0 items-center gap-1">
            <Play className={mark({ own })} aria-hidden />
            {own ? (
              <span className="font-mono break-all">{label}</span>
            ) : (
              <button
                type="button"
                className="hover:text-foreground rounded-sm text-left font-mono break-all
                  hover:underline"
                title={t('comfy.bar.useTargetTitle')}
                onClick={() => onUse(url)}
              >
                {label}
              </button>
            )}
          </span>
          <button
            type="button"
            className="min-w-0 rounded-sm"
            title={t('comfy.bar.openConnectTitle')}
            onClick={() => useComfyConnectDialogStore.getState().open()}
          >
            <ConnectionStatus compact linked />
          </button>
        </div>
      </ComfyTargetContext>
    </li>
  );
}
