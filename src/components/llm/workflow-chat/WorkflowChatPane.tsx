import { Eraser, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';

import { LlmConnectDialog } from '@/components/llm/dialogs/LlmConnectDialog';
import { headerInsetOf, PANE_HEADER_HEIGHT } from '@/components/llm/workflow-chat/pane-region';
import { PaneClearDialog } from '@/components/llm/workflow-chat/PaneClearDialog';
import { PaneLog } from '@/components/llm/workflow-chat/PaneLog';
import { PaneScopes } from '@/components/llm/workflow-chat/PaneScopes';
import { PaneSystemPrompt } from '@/components/llm/workflow-chat/PaneSystemPrompt';
import { PaneTemplates } from '@/components/llm/workflow-chat/PaneTemplates';
import { ChatComposer } from '@/components/llm/workspace/ChatComposer';
import { composerInputId } from '@/components/llm/workspace/composer-id';
import { useEmbedAnchors } from '@/components/ui/embed-anchors';
import { ErrorBoundary } from '@/components/ui/error-boundary';
import { useLlmConnectPrompt } from '@/hooks/chat/use-llm-offline';
import { useAnchorRects } from '@/hooks/ui/use-anchor-registry';
import { t } from '@/i18n';
import { ensurePaneChat, paneChatIdOf } from '@/store/chat/pane-chat';
import { useChatStore } from '@/store/use-chat-store';
import { useSettingsStore } from '@/store/use-settings-store';
import { useSidePanelStore } from '@/store/use-side-panel-store';

export interface WorkflowChatPaneProps {
  readonly tabId: string;
}

export function WorkflowChatPane({ tabId }: WorkflowChatPaneProps): React.ReactElement {
  const chatId = useChatStore((state) => paneChatIdOf(state.chats, tabId));
  const { requested, onClose: onConnectClose } = useLlmConnectPrompt();
  useEffect(() => {
    if (chatId === undefined) ensurePaneChat(tabId);
  }, [chatId, tabId]);

  const closePane = (): void => useSidePanelStore.getState().setChatOpen(false);
  const onKeyDown = (event: React.KeyboardEvent<HTMLElement>): void => {
    if (event.key !== 'Escape' || event.defaultPrevented || event.nativeEvent.isComposing) return;
    if (event.target instanceof Node && event.currentTarget.contains(event.target)) closePane();
  };
  return (
    <section
      className="flex h-full min-h-0 flex-col"
      aria-label={t('workflowChat.name')}
      onKeyDown={onKeyDown}
    >
      <ErrorBoundary label={t('workflowChat.name')} resetKey={chatId ?? tabId}>
        <PaneHeader tabId={tabId} chatId={chatId} onClose={closePane} />
        {chatId === undefined ? null : <PaneBody key={chatId} tabId={tabId} chatId={chatId} />}
      </ErrorBoundary>
      <LlmConnectDialog open={requested} onClose={onConnectClose} />
    </section>
  );
}

function PaneBody({
  tabId,
  chatId,
}: {
  readonly tabId: string;
  readonly chatId: string;
}): React.ReactElement {
  useEffect(() => {
    document.getElementById(composerInputId(chatId))?.focus({ preventScroll: true });
  }, [chatId]);
  return (
    <>
      <PaneLog chatId={chatId} />
      <PaneTemplates tabId={tabId} chatId={chatId} />
      <ChatComposer chatId={chatId} />
      <PaneScopes tabId={tabId} chatId={chatId} />
    </>
  );
}

const HEADER_ICON =
  'hover:bg-muted flex size-7 shrink-0 items-center justify-center rounded disabled:opacity-40';

function PaneHeader({
  tabId,
  chatId,
  onClose,
}: {
  readonly tabId: string;
  readonly chatId: string | undefined;
  readonly onClose: () => void;
}): React.ReactElement {
  const [confirming, setConfirming] = useState(false);
  const empty = useChatStore(
    (state) => chatId === undefined || state.chats[chatId]?.messages.length === 0,
  );
  const dock = useSettingsStore((state) => state.sidePanelDock);
  const inset = useAnchorRects(
    useEmbedAnchors(),
    useShallow((rects) => headerInsetOf(rects, dock)),
  );
  return (
    <header
      className="flex shrink-0 items-start gap-1 border-b pl-3"
      style={{ height: PANE_HEADER_HEIGHT, paddingTop: inset.top, paddingRight: inset.right }}
    >
      <div className="flex min-w-0 flex-1 items-baseline gap-2">
        <h2 className="shrink-0 text-sm leading-7 font-medium">{t('workflowChat.title')}</h2>
        <PaneSystemPrompt tabId={tabId} />
      </div>
      <button
        type="button"
        className={HEADER_ICON}
        disabled={empty}
        aria-label={t('workflowChat.clear')}
        title={t('workflowChat.clear')}
        onClick={() => setConfirming(true)}
      >
        <Eraser className="size-4" aria-hidden />
      </button>
      <button
        type="button"
        className={HEADER_ICON}
        aria-label={t('workflowChat.close')}
        title={t('workflowChat.close')}
        onClick={onClose}
      >
        <X className="size-4" aria-hidden />
      </button>
      <PaneClearDialog tabId={tabId} open={confirming} onClose={() => setConfirming(false)} />
    </header>
  );
}
