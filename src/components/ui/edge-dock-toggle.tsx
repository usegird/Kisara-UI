import { PanelBottom, PanelRight } from 'lucide-react';

import { DIALOG_ICON_CLASS } from '@/components/ui/dialog';
import { edgeDockToggle } from '@/components/ui/edge-overlay';
import { cn } from '@/lib/utils';

interface EdgeDockToggleProps {
  readonly dock: 'right' | 'bottom';
  readonly label: string;
  readonly onClick: () => void;
}

export function EdgeDockToggle({ dock, label, onClick }: EdgeDockToggleProps): React.ReactElement {
  return (
    <button
      type="button"
      className={cn(DIALOG_ICON_CLASS, 'p-1', edgeDockToggle({ dock }))}
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      {dock === 'right' ? (
        <PanelBottom className="size-3.5" aria-hidden />
      ) : (
        <PanelRight className="size-3.5" aria-hidden />
      )}
    </button>
  );
}
