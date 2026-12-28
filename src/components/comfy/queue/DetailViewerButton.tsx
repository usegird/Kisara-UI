import { Images } from 'lucide-react';

import { DIALOG_ICON_CLASS } from '@/components/ui/dialog-header';
import { TOUR_DETAIL_VIEWER_OPEN } from '@/components/ui/tour-anchors';
import { t } from '@/i18n';

export interface DetailViewerButtonProps {
  readonly onOpenViewer: () => void;
  readonly disabled: boolean;
}

export function DetailViewerButton({
  onOpenViewer,
  disabled,
}: DetailViewerButtonProps): React.ReactElement {
  return (
    <button
      type="button"
      className={DIALOG_ICON_CLASS}
      aria-label={t('queue.detail.openViewer')}
      data-tour={TOUR_DETAIL_VIEWER_OPEN}
      title={t('queue.detail.openViewerHint')}
      disabled={disabled}
      onClick={onOpenViewer}
    >
      <Images className="size-4" aria-hidden />
    </button>
  );
}
