import { RefreshCw } from 'lucide-react';

import { DIALOG_ICON_CLASS } from '@/components/ui/dialog';
import { refreshIcon } from '@/components/ui/refresh-icon';
import { t } from '@/i18n';
import { guardPress } from '@/lib/press-guard';

export interface ImageRefreshButtonProps {
  readonly title: string;
  readonly loading: boolean;
  readonly disabled: boolean;
  readonly onRefresh: () => void;
}

export function ImageRefreshButton({
  title,
  loading,
  disabled,
  onRefresh,
}: ImageRefreshButtonProps): React.ReactElement {
  return (
    <button
      type="button"
      className={DIALOG_ICON_CLASS}
      aria-label={t('imagePicker.refresh.label')}
      title={title}
      disabled={loading || disabled}
      onClick={guardPress('image-options-reload', onRefresh)}
    >
      <RefreshCw className={refreshIcon({ loading })} aria-hidden />
    </button>
  );
}
