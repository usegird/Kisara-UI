import { cva } from 'class-variance-authority';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { useShallow } from 'zustand/react/shallow';

import { LlmBudgetDialog } from '@/components/llm/dialogs/LlmBudgetDialog';
import {
  MIN_PANE_HEIGHT,
  MIN_PANE_WIDTH,
  paneHeightOf,
  paneWidthOf,
} from '@/components/llm/workflow-chat/pane-region';
import { WorkflowChatPane } from '@/components/llm/workflow-chat/WorkflowChatPane';
import { useEmbedAnchor, useEmbedAnchors } from '@/components/ui/embed-anchors';
import { PaneDivider } from '@/components/ui/pane-divider';
import { useAnchorRects } from '@/hooks/ui/use-anchor-registry';
import { useNarrowScreen } from '@/hooks/ui/use-narrow-screen';
import { t } from '@/i18n';
import { useChatPaneStore } from '@/store/use-chat-pane-store';
import { useSettingsStore } from '@/store/use-settings-store';
import { useSidePanelStore } from '@/store/use-side-panel-store';
import { useTabsStore } from '@/store/use-tabs-store';

export function WorkflowChatHost(): React.ReactElement {
  const open = useSidePanelStore((state) => state.chatOpen);
  const slide = useSidePanelStore((state) => state.chatSlide);
  useEffect(() => {
    if (slide === null) return;
    const timer = window.setTimeout(useSidePanelStore.getState().endChatSlide, SLIDE_MS);
    return () => window.clearTimeout(timer);
  }, [slide]);
  const tabId = useTabsStore((state) => {
    const active = state.tabs.find((tab) => tab.id === state.activeId);
    return active === undefined || active.kind === 'image' ? null : active.id;
  });
  return (
    <>
      {(open || slide === 'out') && tabId !== null ? (
        <PlacedPane tabId={tabId} slide={slide} />
      ) : null}
      <LlmBudgetDialog />
    </>
  );
}

const SLIDE_MS = 200;

const paneFrame = cva('absolute z-20 overflow-clip', {
  variants: {
    dock: { right: 'inset-y-0 right-0', bottom: 'inset-x-0 bottom-0' },
    moving: { true: '', false: '' },
  },
  compoundVariants: [
    { dock: 'right', moving: false, className: 'shadow-[-6px_0_12px_-4px_rgb(0_0_0/0.35)]' },
    { dock: 'bottom', moving: false, className: 'shadow-[0_-6px_12px_-4px_rgb(0_0_0/0.35)]' },
  ],
});

const paneSheet = cva('llm-tone bg-background flex size-full', {
  variants: {
    dock: { right: 'flex-row', bottom: 'flex-col' },
    slide: {
      in: 'animate-in animation-duration-200 motion-reduce:animate-none',
      out: `animate-out animation-duration-200 fill-mode-forwards motion-reduce:invisible
        motion-reduce:animate-none`,
      none: '',
    },
  },
  compoundVariants: [
    { dock: 'right', slide: 'in', className: 'slide-in-from-right' },
    { dock: 'right', slide: 'out', className: 'slide-out-to-right' },
    { dock: 'bottom', slide: 'in', className: 'slide-in-from-bottom' },
    { dock: 'bottom', slide: 'out', className: 'slide-out-to-bottom' },
  ],
});

function PlacedPane({
  tabId,
  slide,
}: {
  readonly tabId: string;
  readonly slide: 'in' | 'out' | null;
}): React.ReactElement | null {
  const sheet = useRef<HTMLDivElement>(null);
  const leaving = slide === 'out';
  useLayoutEffect(() => {
    const focused = document.activeElement;
    if (leaving && focused instanceof HTMLElement && sheet.current?.contains(focused)) {
      focused.blur();
    }
  }, [leaving]);
  const narrow = useNarrowScreen();
  const dock = useSettingsStore((state) => state.sidePanelDock);
  const height = useChatPaneStore((state) => state.height);
  const chatPane = useChatPaneStore((state) => state.width);
  const widths = useSettingsStore(
    useShallow(({ columnWidths: { cards, variables, queue } }) => ({
      cards,
      variables,
      queue,
    })),
  );
  const size = useAnchorRects(useEmbedAnchors(), (rects) =>
    dock === 'right'
      ? paneWidthOf(rects, { ...widths, chatPane }, narrow)
      : paneHeightOf(rects, height),
  );
  const attachPane = useEmbedAnchor('chatPane');
  if (size === 0) return null;
  return (
    <div
      ref={attachPane}
      data-flow-overlay
      inert={leaving}
      className={paneFrame({ dock, moving: slide !== null })}
      style={dock === 'right' ? { width: size } : { height: size }}
    >
      <div ref={sheet} className={paneSheet({ dock, slide: slide ?? 'none' })}>
        {narrow && dock === 'right' ? null : (
          <PaneDivider
            label={t('workflowChat.name')}
            size={size}
            side={dock}
            onResize={dock === 'right' ? resizeWidth : resizeHeight}
          />
        )}
        <div className="bg-pane min-h-0 min-w-0 flex-1">
          <WorkflowChatPane tabId={tabId} />
        </div>
      </div>
    </div>
  );
}

function resizeWidth(size: number): void {
  useChatPaneStore.getState().resize({ width: Math.max(MIN_PANE_WIDTH, size) });
}

function resizeHeight(size: number): void {
  useChatPaneStore.getState().resize({ height: Math.max(MIN_PANE_HEIGHT, size) });
}
