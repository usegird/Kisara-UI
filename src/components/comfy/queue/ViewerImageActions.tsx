import { cva } from 'class-variance-authority';
import { FolderInput, UserRoundPlus } from 'lucide-react';

import { ViewerHandoffMenu } from '@/components/comfy/queue/ViewerHandoffMenu';
import { cardIcon } from '@/components/shared/card-icon';
import { DIALOG_ICON_CLASS } from '@/components/ui/dialog-header';
import { toastError, toastSuccess } from '@/components/ui/toast-manager';
import { TOUR_VIEWER_HANDOFF } from '@/components/ui/tour-anchors';
import { useChatFromImage } from '@/hooks/comfy/use-chat-from-image';
import { useImageGone } from '@/hooks/comfy/use-image-gone';
import { useSaveToOutput } from '@/hooks/comfy/use-save-to-output';
import { t } from '@/i18n';
import { guardPress } from '@/lib/press-guard';
import type { OutputFileRef } from '@/port/files';

const actionsBox = cva('flex items-center', {
  variants: {
    place: {
      corner: 'absolute top-1 right-1 z-10 gap-0.5',
      belowBar: 'absolute top-[calc(2rem+1px+0.25rem)] right-1 z-10 gap-0.5',
      belowBarOnImage: `absolute top-[max(0.25rem,calc(2rem+1px+0.25rem-50cqh+50%))] right-1 z-10
        gap-0.5`,
      row: 'ml-auto shrink-0 gap-1',
    },
  },
});

const actionIcon = cva('', {
  variants: {
    look: {
      overlay: `${cardIcon({ shown: 'hover' })} group-focus-within:disabled:opacity-40
        group-hover:disabled:opacity-40 pointer-coarse:disabled:opacity-40`,
      plain: `${DIALOG_ICON_CLASS} [&_svg]:size-3.5`,
    },
  },
});

export type ViewerActionsPlace = 'corner' | 'belowBar' | 'belowBarOnImage' | 'row';

interface ViewerImageActionsProps {
  readonly file: OutputFileRef;
  readonly place?: ViewerActionsPlace | undefined;
}

export function ViewerImageActions({
  file,
  place = 'corner',
}: ViewerImageActionsProps): React.ReactElement {
  const stop = (event: React.SyntheticEvent): void => event.stopPropagation();
  const stopPress = (event: React.KeyboardEvent): void => {
    if (event.key === 'Enter' || event.key === ' ') event.stopPropagation();
  };
  const inRow = place === 'row';
  const iconClass = actionIcon({ look: inRow ? 'plain' : 'overlay' });
  return (
    <span
      className={actionsBox({ place })}
      onClick={stop}
      onPointerDown={stop}
      onKeyDown={stopPress}
    >
      <ChatFromImageButton file={file} className={iconClass} />
      <ViewerHandoffMenu
        file={file}
        className={iconClass}
        tour={inRow ? undefined : TOUR_VIEWER_HANDOFF}
      />
      {file.type === 'temp' ? <SaveToOutputButton file={file} className={iconClass} /> : null}
    </span>
  );
}

function ChatFromImageButton({
  file,
  className,
}: {
  readonly file: OutputFileRef;
  readonly className: string;
}): React.ReactElement {
  const { start, starting } = useChatFromImage();
  const gone = useImageGone(file);
  const onStart = (event: React.MouseEvent<HTMLButtonElement>): void => {
    const separate = event.currentTarget.ownerDocument !== document;
    void start(file).then((failure) => {
      if (failure !== null) toastError(t('queue.viewer.avatarChat.failed'), failure);
      else if (separate) toastSuccess(t('queue.viewer.avatarChat.opened'));
    });
  };
  return (
    <button
      type="button"
      className={className}
      aria-label={t('queue.viewer.avatarChat.label')}
      title={gone ? t('queue.viewer.gone.hint') : t('queue.viewer.avatarChat.title')}
      disabled={starting || gone}
      onClick={guardPress('viewer-avatar-chat', onStart)}
    >
      <UserRoundPlus className="size-4" aria-hidden />
    </button>
  );
}

function SaveToOutputButton({
  file,
  className,
}: {
  readonly file: OutputFileRef;
  readonly className: string;
}): React.ReactElement {
  const { save, saving } = useSaveToOutput();
  const gone = useImageGone(file);
  const onSave = (): void => {
    void save(file).then((outcome) => {
      if (outcome.ok) toastSuccess(t('queue.viewer.saveOutput.saved', { name: outcome.value }));
      else toastError(t('queue.viewer.saveOutput.failed'), outcome.message);
    });
  };
  return (
    <button
      type="button"
      className={className}
      aria-label={t('queue.viewer.saveOutput.label', { name: file.filename })}
      title={gone ? t('queue.viewer.gone.hint') : t('queue.viewer.saveOutput.title')}
      disabled={saving || gone}
      onClick={guardPress('viewer-save-output', onSave)}
    >
      <FolderInput className="size-4" aria-hidden />
    </button>
  );
}
