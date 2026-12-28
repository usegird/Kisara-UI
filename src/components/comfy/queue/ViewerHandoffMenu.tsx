import { Menu } from '@base-ui/react/menu';
import { SendHorizontal } from 'lucide-react';
import { useState } from 'react';

import { MENU_ITEM_CLASS } from '@/components/ui/menu-item';
import { toastError } from '@/components/ui/toast-manager';
import { tourHandoffItem } from '@/components/ui/tour-anchors';
import type { ImageTarget } from '@/graph/image-targets';
import { useImageGone } from '@/hooks/comfy/use-image-gone';
import { useImageHandoff } from '@/hooks/run/use-image-handoff';
import { t } from '@/i18n';
import { isVideoFile } from '@/lib/media-file';
import { guardPress } from '@/lib/press-guard';
import type { OutputFileRef } from '@/port/files';

const MENU_COLLISION = { side: 'flip', align: 'shift', fallbackAxisSide: 'none' } as const;

interface ViewerHandoffMenuProps {
  readonly file: OutputFileRef;
  readonly className: string;
  readonly tour?: string | undefined;
}

export function ViewerHandoffMenu({
  file,
  className,
  tour,
}: ViewerHandoffMenuProps): React.ReactElement | null {
  const { targets, runWith, busy } = useImageHandoff();
  const gone = useImageGone(file);
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const attachTrigger = (element: HTMLElement | null): void => {
    setContainer(element?.ownerDocument.body ?? null);
  };
  if (isVideoFile(file.filename)) return null;

  const empty = targets.length === 0;
  const onRun = (target: ImageTarget): void => {
    void runWith(target, file).then((outcome) => {
      if (outcome === 'gone') toastError(t('queue.viewer.gone.failed'));
    });
  };
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger
        ref={attachTrigger}
        className={className}
        aria-label={t('queue.viewer.handoff.label')}
        data-tour={tour}
        title={titleOf(empty, gone)}
        disabled={empty || gone}
      >
        <SendToFlowIcon />
      </Menu.Trigger>
      <Menu.Portal container={container}>
        <Menu.Positioner
          className="z-50 outline-none"
          side="bottom"
          align="end"
          sideOffset={4}
          collisionAvoidance={MENU_COLLISION}
        >
          <Menu.Popup
            className="bg-popover text-popover-foreground max-h-80 min-w-48 overflow-y-auto
              rounded-md border p-1 text-xs shadow-md outline-none"
          >
            {targets.map((target) => (
              <Menu.Item
                key={target.key}
                className={MENU_ITEM_CLASS}
                data-tour={tourHandoffItem(target.tab.id, target.view.id, target.row.widgetName)}
                disabled={busy}
                onClick={guardPress('viewer-handoff-run', () => onRun(target))}
              >
                <SendHorizontal className="size-3.5 shrink-0" aria-hidden />
                <span className="truncate">{targetLabelOf(target)}</span>
              </Menu.Item>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

function titleOf(empty: boolean, gone: boolean): string {
  if (gone) return t('queue.viewer.gone.hint');
  return empty ? t('queue.viewer.handoff.none') : t('queue.viewer.handoff.hint');
}

function targetLabelOf({ tab, view }: ImageTarget): string {
  return t('queue.viewer.handoff.target', {
    tab: tab.name,
    number: view.index ?? '',
    node: view.comment.length > 0 ? view.comment : view.displayName,
  });
}

function SendToFlowIcon(): React.ReactElement {
  return (
    <svg
      className="size-4"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
      <path d="M17.5 10v4" />
      <path d="M3 12h8" />
      <path d="m8 9 3 3-3 3" />
    </svg>
  );
}
