import { cva } from 'class-variance-authority';
import { useEffect, useRef } from 'react';

import { useEmbedAnchors } from '@/components/ui/embed-anchors';
import type { SideColumnToggle } from '@/components/ui/side-column-kit';
import { sideTabLabel } from '@/components/ui/side-tab-label';
import { cn } from '@/lib/utils';
import type { SidePanelDock } from '@/store/use-settings-store';

const iconButton = cva('flex size-7 items-center justify-center rounded', {
  variants: {
    pressed: {
      true: 'bg-foreground/10 text-foreground',
      false: 'text-muted-foreground hover:text-foreground hover:bg-muted',
    },
  },
});

const stateTone = cva('', {
  variants: {
    tone: {
      none: '',
      live: 'text-foreground',
      busy: 'bg-foreground text-background hover:bg-foreground/85 hover:text-background',
    },
    pressed: { true: '', false: '' },
  },
  compoundVariants: [
    { tone: 'live', pressed: true, className: 'bg-success/50' },
    { tone: 'live', pressed: false, className: 'bg-success/25 hover:bg-success/40' },
  ],
});

export interface SideColumnToggleButtonProps {
  readonly toggle: SideColumnToggle;
  readonly dock: SidePanelDock;
  readonly anchor: 'tabsToggle' | 'railToggle';
  readonly className?: string | undefined;
}

export function SideColumnToggleButton({
  toggle,
  dock,
  anchor,
  className,
}: SideColumnToggleButtonProps): React.ReactElement {
  const button = useRef<HTMLButtonElement>(null);
  const wasPressed = useRef(false);
  const register = useEmbedAnchors()?.register;
  useEffect(() => {
    const attach = register?.(anchor);
    attach?.(button.current);
    return () => attach?.(null);
  }, [register, anchor]);
  useEffect(() => {
    if (wasPressed.current && !toggle.pressed && document.activeElement === document.body) {
      button.current?.focus();
    }
    wasPressed.current = toggle.pressed;
  }, [toggle.pressed]);
  return (
    <button
      ref={button}
      type="button"
      className={cn(
        'relative shrink-0 focus-visible:outline-2 disabled:opacity-40',
        dock === 'right'
          ? iconButton({ pressed: toggle.pressed })
          : sideTabLabel({ active: toggle.pressed, alert: 'none' }),
        stateTone({ tone: toggle.tone, pressed: toggle.pressed }),
        className,
      )}
      disabled={toggle.disabled}
      aria-pressed={toggle.pressed}
      aria-label={toggle.label}
      title={toggle.hint ?? toggle.label}
      onClick={toggle.onPress}
    >
      {toggle.icon}
      {dock === 'bottom' ? toggle.text : null}
      {toggle.marked ? (
        <span className="bg-warning absolute top-0.5 right-0.5 size-2 rounded-full" aria-hidden />
      ) : null}
    </button>
  );
}
