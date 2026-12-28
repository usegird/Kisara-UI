import { cva } from 'class-variance-authority';

import { ComfyConnectPanel } from '@/components/comfy/dialogs/ComfyConnectPanel';
import { DialogFrame } from '@/components/ui/dialog';
import { useComfyTarget } from '@/hooks/comfy/use-comfy-target';
import { useNarrowerThan } from '@/hooks/ui/use-narrow-screen';
import { t } from '@/i18n';
import { useComfyConnectDialogStore } from '@/store/use-comfy-connect-dialog-store';
import { targetKeyOf } from '@/store/use-comfy-targets-store';
import { useConnectionStore } from '@/store/use-connection-store';
import { useSettingsStore } from '@/store/use-settings-store';
import { useSidePanelStore } from '@/store/use-side-panel-store';

const DIALOG_MAX_WIDTH = 576;

const POPUP_LAYER = 51;

const scrim = cva('absolute inset-0 bg-black/40', {
  variants: { underPane: { true: 'z-20', false: 'z-50' } },
});

export interface ComfyConnectDialogProps {
  readonly auto: boolean;
  readonly pinned: boolean;
  readonly covered: boolean;
  readonly listShown: boolean;
  readonly tabId: string;
}

export function ComfyConnectDialog({
  auto,
  pinned,
  covered,
  listShown,
  tabId,
}: ComfyConnectDialogProps): React.ReactElement {
  const requested = useComfyConnectDialogStore((state) => state.requested);
  const target = targetKeyOf(useComfyTarget());
  const dismissed = useComfyConnectDialogStore((state) =>
    pinned ? state.dismissedOn === tabId : state.dismissedTargets.includes(target),
  );
  const offline = useOffline();
  const listWidth = useSettingsStore((state) => state.chatSidebarWidth);
  const overlapsList = useNarrowerThan(listShown ? DIALOG_MAX_WIDTH + listWidth * 2 : 0);
  const open = !covered && !overlapsList && (requested || (auto && offline && !dismissed));
  const underPane = useSidePanelStore((state) => state.chatOpen || state.chatSlide !== null);
  const close = (): void => {
    const store = useComfyConnectDialogStore.getState();
    if (pinned) store.closeOn(tabId, target);
    else store.closeFor(target);
  };
  return (
    <>
      {open && !pinned ? (
        <div aria-hidden data-connect-scrim className={scrim({ underPane })} onClick={close} />
      ) : null}
      <DialogFrame
        id="comfy-connect"
        size="smWideTop"
        modal={false}
        layer={POPUP_LAYER}
        open={open}
        onOpenChange={(next) => {
          if (!next) close();
        }}
        title={t('comfy.connect.heading')}
      >
        <div className="max-h-[calc(100dvh-10rem)] overflow-y-auto">
          {open ? <ComfyConnectPanel /> : null}
        </div>
      </DialogFrame>
    </>
  );
}

function useOffline(): boolean {
  const autoTried = useComfyConnectDialogStore((state) => state.autoTried);
  return useConnectionStore(
    (state) =>
      autoTried &&
      !state.pausing &&
      (state.socketTimeout === null || state.socketTimeout === 'closed') &&
      (state.status === 'disconnected' || state.status === 'failed'),
  );
}
