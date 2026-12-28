import { cva } from 'class-variance-authority';
import { Paperclip } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import { CHAT_COMMANDS, PANE_COMMANDS, tabCompletionOf } from '@/chat/commands';
import { isStreaming } from '@/chat/edit';
import { startProposalOf } from '@/chat/edit-calls';
import type { Attachment } from '@/chat/types';
import { BooksOpenButton } from '@/components/llm/choice/BooksOpenButton';
import { LlmModelButton } from '@/components/llm/dialogs/LlmModelDialog';
import { useCloudConsent, type CloudConsent } from '@/components/llm/side-panel/use-cloud-consent';
import { attachFiles } from '@/components/llm/workspace/attach-files';
import { AttachErrors, AttachmentFitNotice } from '@/components/llm/workspace/AttachmentFitNotice';
import { ChatSaveNotice } from '@/components/llm/workspace/ChatSaveNotice';
import { composerInputId } from '@/components/llm/workspace/composer-id';
import { CommandHints } from '@/components/llm/workspace/ComposerCommands';
import { AttachedItems, SendButton } from '@/components/llm/workspace/ComposerParts';
import { OverLimitNotice } from '@/components/llm/workspace/OverLimitNotice';
import { useClearCommand } from '@/components/llm/workspace/use-clear-command';
import { useCommandHints } from '@/components/llm/workspace/use-command-hints';
import { useSendState } from '@/components/llm/workspace/use-send-state';
import { useUnknownCommand } from '@/components/llm/workspace/use-unknown-command';
import { useEmbedAnchor } from '@/components/ui/embed-anchors';
import { useDraftFit } from '@/hooks/chat/use-draft-fit';
import { useLlmTarget } from '@/hooks/chat/use-llm-target';
import { useIsPaneChat } from '@/hooks/chat/use-pane-chat';
import { useCoarsePointer } from '@/hooks/ui/use-narrow-screen';
import { t, type MessageKey } from '@/i18n';
import { isComposingKey } from '@/lib/text-entry';
import { consultExampleOf } from '@/store/chat/consult-start';
import { llmKeyPort } from '@/store/ports/llm-key-port';
import { useAttachmentSummaryStore } from '@/store/use-attachment-summary-store';
import { refreshLorePreview, useChatStore } from '@/store/use-chat-store';
import { useLlmConnectDialogStore } from '@/store/use-llm-connect-dialog-store';
import { useLlmProfilesStore } from '@/store/use-llm-profiles-store';
import { useSettingsStore } from '@/store/use-settings-store';

const composerColumn = cva('relative px-4 pt-[10px]', {
  variants: { pane: { true: '', false: 'mx-auto max-w-3xl md:pb-column-bottom' } },
});

const aiNotice = cva('text-muted-foreground text-[11px]', {
  variants: {
    pane: {
      true: 'py-1 text-center leading-tight',
      false: `max-md:py-1 max-md:text-center max-md:leading-tight md:absolute md:inset-x-0
        md:bottom-0 md:flex md:h-column-bottom md:items-center md:justify-center md:leading-none`,
    },
  },
});

const TALL_LINES = 3.5;

const NO_ATTACHMENTS: readonly Attachment[] = [];

function placeholderKey(pane: boolean, touch: boolean): MessageKey {
  if (pane) return touch ? 'workflowChat.inputPlaceholderTouch' : 'workflowChat.inputPlaceholder';
  return touch ? 'llm.chat.input' : 'llm.chat.inputPlaceholder';
}

export interface ChatComposerProps {
  readonly chatId: string;
}

export function ChatComposer({ chatId }: ChatComposerProps): React.ReactElement {
  const draft = useChatStore((state) => state.drafts[chatId] ?? '');
  const attachments = useChatStore((state) => state.draftAttachments[chatId] ?? NO_ATTACHMENTS);
  const streaming = useChatStore((state) => {
    const chat = state.chats[chatId];
    return chat !== undefined && isStreaming(chat);
  });
  const sendState = useSendState(chatId);
  const sendable = sendState === 'ready';
  const store = useChatStore.getState();
  const empty = draft.trim().length === 0 && attachments.length === 0;
  const fit = useDraftFit(chatId);
  const summarizing = useAttachmentSummaryStore(
    (state) => state.states[chatId]?.kind === 'running',
  );
  const blocked = fit?.kind === 'blocked' || summarizing;
  const fileInput = useRef<HTMLInputElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const touch = useCoarsePointer();
  const attachChatColumn = useEmbedAnchor('chatColumn');
  const [modelOpen, setModelOpen] = useState(false);
  const { profileId } = useLlmTarget();
  const consent = useCloudConsent();
  const clearCommand = useClearCommand(chatId);
  const started = useChatStore((state) => startProposalOf(state.chats[chatId]));
  const example = useChatStore((state) => consultExampleOf(state.chats[chatId]));
  const proposal = started ?? example;
  const pane = useIsPaneChat(chatId);
  const commands = pane ? PANE_COMMANDS : CHAT_COMMANDS;
  const hints = useCommandHints(draft, commands, (text) => store.setDraft(chatId, text));
  const unknownCommand = useUnknownCommand(draft, commands);

  useEffect(() => {
    const element = input.current;
    if (element === null) return;
    let frame = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const style = getComputedStyle(element);
        const padding = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
        const lines = (element.scrollHeight - padding) / parseFloat(style.lineHeight);
        const tall = String(lines > TALL_LINES);
        if (element.dataset.tall !== tall) element.dataset.tall = tall;
      });
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);

  const isCommandTaken = (): boolean => clearCommand.request() || unknownCommand.request();

  const send = (): void => {
    if (isCommandTaken()) return;
    if (sendState === 'connect' && !empty) useLlmConnectDialogStore.getState().open();
    if (sendState === 'model' && !empty) setModelOpen(true);
    if (sendState === 'key' && !empty) openKeyEntry(profileId, consent.confirmFor);
    if (!sendable || blocked) return;
    const first = (useChatStore.getState().chats[chatId]?.messages.length ?? 0) === 0;
    if (first && !pane && typeof document.startViewTransition === 'function') {
      document.startViewTransition(() => flushSync(() => store.send(chatId)));
    } else {
      store.send(chatId);
    }
  };

  const onDraftChange = (event: React.ChangeEvent<HTMLTextAreaElement>): void =>
    store.setDraft(chatId, event.target.value);
  const onDraftBlur = (): void => refreshLorePreview(chatId);
  const onDraftKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>): void => {
    if (isComposingKey(event)) return;
    if (hints.onKeyDown(event)) return;
    if (event.key === 'Escape' && streaming) {
      event.preventDefault();
      store.stop(chatId);
      return;
    }
    const filled = event.key === 'Tab' ? tabCompletionOf(draft, proposal, commands) : null;
    if (filled !== null) {
      event.preventDefault();
      store.setDraft(chatId, filled);
      return;
    }
    if (event.key === 'Enter' && (touch ? event.ctrlKey || event.metaKey : !event.shiftKey)) {
      event.preventDefault();
      send();
    }
  };
  const onPickCommand = (text: string): void => {
    store.setDraft(chatId, text);
    input.current?.focus();
  };
  const onAttachClick = (): void => fileInput.current?.click();
  const onFileChange = (event: React.ChangeEvent<HTMLInputElement>): void => {
    void attachFiles(chatId, [...(event.target.files ?? [])]);
    event.target.value = '';
  };
  const onRemoveAttachment = (index: number): void => {
    const summary = useAttachmentSummaryStore.getState();
    summary.stop(chatId);
    summary.clearFailure(chatId);
    store.removeDraftAttachment(chatId, index);
  };
  const onStop = (): void => store.stop(chatId);

  return (
    <div className="pr-(--chat-pad-r) pl-(--chat-pad-l)">
      <div className="mx-auto max-w-3xl px-4 pt-2 empty:hidden">
        <ChatSaveNotice chatId={chatId} />
      </div>
      <div ref={pane ? undefined : attachChatColumn} className={composerColumn({ pane })}>
        <AttachErrors chatId={chatId} />
        <AttachmentFitNotice chatId={chatId} attachments={attachments} fit={fit} />
        <OverLimitNotice chatId={chatId} />
        <div
          className="bg-muted/60 focus-within:bg-muted focus-within:outline-ring relative flow-root
            focus-within:outline-1 rounded-[calc(var(--radius-base)*2)]"
          style={{ viewTransitionName: 'chat-composer' }}
        >
          <CommandHints
            candidates={hints.candidates}
            active={hints.active}
            onPick={onPickCommand}
          />
          {hints.candidates.length === 0 ? unknownCommand.notice : null}
          <AttachedItems attachments={attachments} onRemove={onRemoveAttachment} />
          <textarea
            ref={input}
            id={composerInputId(chatId)}
            className="field-sizing-content block max-h-48 min-h-[calc(3lh+13px)] w-full
              resize-none bg-transparent px-[13px] pt-[13px] pb-0 text-sm outline-none
              data-[tall=true]:pb-[5px]"
            rows={3}
            value={draft}
            aria-label={t('llm.chat.input')}
            placeholder={proposal ?? t(placeholderKey(pane, touch))}
            onChange={onDraftChange}
            onBlur={onDraftBlur}
            onKeyDown={onDraftKeyDown}
          />
          <div className="-mt-[10px] flex items-start justify-between gap-1 px-3 pt-0 pb-1.5">
            {pane ? null : (
              <>
                <button
                  type="button"
                  className="text-muted-foreground hover:text-foreground hover:bg-background/60 inline-flex
                h-6 w-8 items-center justify-center rounded-md"
                  aria-label={t('llm.chat.attach')}
                  title={t('llm.chat.attach')}
                  onClick={onAttachClick}
                >
                  <Paperclip className="size-4" aria-hidden />
                </button>
                <input ref={fileInput} type="file" multiple hidden onChange={onFileChange} />
              </>
            )}
            {pane ? null : <BooksOpenButton chatId={chatId} />}
            <div className="ml-auto flex items-start gap-1">
              <ComposerModel
                open={modelOpen}
                onOpenChange={setModelOpen}
                attention={sendState === 'model'}
              />
              <SendButton
                streaming={streaming}
                sendState={sendState}
                empty={empty}
                blocked={blocked}
                onStop={onStop}
                onSend={send}
                onChooseModel={() => setModelOpen(true)}
                onSetKey={() => openKeyEntry(profileId, consent.confirmFor)}
              />
              {consent.dialog}
              {clearCommand.dialog}
            </div>
          </div>
        </div>
        <p className={aiNotice({ pane })}>{t('llm.chat.aiNotice')}</p>
      </div>
    </div>
  );
}

function ComposerModel({
  open,
  onOpenChange,
  attention,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly attention: boolean;
}): React.ReactElement {
  const { profileId, model } = useLlmTarget();
  const onModelChange = (next: string): void =>
    useSettingsStore.getState().setLlmTarget({ model: next });
  return (
    <LlmModelButton
      profileId={profileId}
      value={model}
      onValueChange={onModelChange}
      open={open}
      onOpenChange={onOpenChange}
      attention={attention}
    />
  );
}

function openKeyEntry(profileId: string | null, confirmFor: CloudConsent['confirmFor']): void {
  const profile = useLlmProfilesStore.getState().profiles.find((item) => item.id === profileId);
  if (profile === undefined || profile.baseUrl.trim().length === 0) return;
  confirmFor(profile.baseUrl, () => {
    if (llmKeyPort().openEntry(profile.baseUrl) !== 'opened') {
      useLlmConnectDialogStore.getState().open();
    }
  });
}
