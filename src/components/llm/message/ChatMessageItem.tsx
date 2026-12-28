import { cva } from 'class-variance-authority';
import { X } from 'lucide-react';
import { useState } from 'react';

import { chatNameSources } from '@/chat/chat-sources';
import { diceBodyPartsOf, type DiceBodyPart } from '@/chat/dice-roll';
import { selectedCandidate } from '@/chat/edit';
import { applyMacros } from '@/chat/macros';
import { isEditToolName } from '@/chat/prompt-edit-parse';
import type { Candidate, ChatMessage, ToolCallRecord } from '@/chat/types';
import { EditCallList } from '@/components/llm/edit-call/EditCallList';
import {
  MessageActions,
  QuietStepSwitch,
  WriteReplyButton,
} from '@/components/llm/message/ChatMessageActions';
import {
  MessageBody,
  MessageEnd,
  NearLimitNotice,
  Reasoning,
  TrimmedNotice,
} from '@/components/llm/message/ChatMessageParts';
import { CommandNotes } from '@/components/llm/message/CommandNotes';
import { PurgeMarker } from '@/components/llm/message/PurgeMarker';
import {
  buildCandidateFigures,
  liveTiming,
  useResponseStats,
} from '@/components/llm/message/response-figures';
import { ResponseStatsPanel } from '@/components/llm/message/ResponseStats';
import type { ArgumentEdits, ShownRun, ShownRuns } from '@/components/llm/message/tool-call-runs';
import { ToolCallList } from '@/components/llm/message/ToolCallCard';
import { ToolCallImages } from '@/components/llm/message/ToolCallImages';
import { ToolCallGenerateRow, type GenerateRow } from '@/components/llm/message/ToolCallStatus';
import { RenderProbe } from '@/components/ui/render-probe';
import { useIsPaneChat } from '@/hooks/chat/use-pane-chat';
import { t } from '@/i18n';
import type { GenerateFailure } from '@/store/run/workflow-tool-run';
import { useChatStore } from '@/store/use-chat-store';

const row = cva(
  'group/message relative flex flex-col gap-1 rounded-md outline-none focus-visible:ring-2',
  {
    variants: { role: { user: 'items-end', assistant: 'items-start' } },
  },
);

const PLACED_REMOVE =
  'text-muted-foreground hover:text-foreground hover:bg-muted absolute top-0 right-0 inline-flex ' +
  'size-6 items-center justify-center rounded';

export interface ChatMessageItemProps {
  readonly chatId: string;
  readonly messageId: string;
  readonly last: boolean;
  readonly canGenerate: boolean;
  readonly canRollback: boolean;
  readonly onRollback: (messageId: string) => void;
  readonly onFork: (messageId: string) => void;
  readonly beforeSend?: boolean | undefined;
}

export function ChatMessageItem({
  chatId,
  messageId,
  last,
  canGenerate,
  canRollback,
  onRollback,
  onFork,
  beforeSend = false,
}: ChatMessageItemProps): React.ReactElement | null {
  const message = useChatStore((state) =>
    state.chats[chatId]?.messages.find((item) => item.id === messageId),
  );
  const [editing, setEditing] = useState<string | null>(null);
  const [statsOpen, setStatsOpen] = useState(false);
  const [shownRuns, setShownRuns] = useState<ShownRuns>(new Map());
  const [argumentEdits, setArgumentEdits] = useState<ArgumentEdits>(new Map());
  const [generateRow, setGenerateRow] = useState<GenerateRow | null>(null);
  const generating = generateRow?.kind === 'generating';
  const stats = useResponseStats(chatId, messageId, message?.selected ?? 0);
  const character = useChatStore((state) => state.chats[chatId]?.character ?? null);
  const persona = useChatStore((state) => state.chats[chatId]?.persona ?? null);
  const pane = useIsPaneChat(chatId);
  if (message === undefined) return null;

  const names = chatNameSources(character, persona);
  const show = (text: string): string => applyMacros(text, names, 'show');
  const candidate = selectedCandidate(message);
  const content = show(contentOf(candidate));
  const diceParts = dicePartsOf(candidate, show);
  const streaming = isStreamingCandidate(candidate);
  const quiet = isQuiet(message, last, beforeSend);
  const toolCalls = workflowCallsOf(candidate);
  const figures = figuresOf(message, candidate, stats);
  const roleName = t(message.role === 'user' ? 'llm.chat.user' : 'llm.chat.assistant');
  const store = useChatStore.getState();

  const step = (delta: number): void =>
    store.selectCandidate(chatId, message.id, message.selected + delta);
  const onArticleKeyDown = (event: React.KeyboardEvent<HTMLElement>): void => {
    if (event.target !== event.currentTarget || message.candidates.length < 2) return;
    if (event.key === 'ArrowLeft') step(-1);
    else if (event.key === 'ArrowRight') step(1);
    else return;
    event.preventDefault();
  };
  const onEditSave = (): void => {
    if (editing === null) return;
    store.updateMessage(chatId, message.id, editing);
    setEditing(null);
  };
  const onEditCancel = (): void => setEditing(null);
  const onRetry = (): void => store.retry(chatId);
  const onRollbackClick = (): void => onRollback(message.id);
  const onStatsToggle = (): void => setStatsOpen(!statsOpen);
  const onEditClick = (): void => setEditing(candidate?.content ?? '');
  const onForkClick = (): void => onFork(message.id);
  const onGenerateStart = (name: string): void => setGenerateRow({ kind: 'generating', name });
  const onGenerateEnd = (result: GenerateFailure | null): void => {
    const name = generateRow?.kind === 'generating' ? generateRow.name : '';
    setGenerateRow(
      result === null || result.failure.kind === 'stopped'
        ? null
        : { kind: 'failed', name, failure: result.failure, attempt: result.attempt },
    );
  };
  const onDeleteClick = (): void => store.removeMessage(chatId, message.id);
  const onShowRun = (callId: string, shown: ShownRun): void =>
    setShownRuns(new Map(shownRuns).set(callId, shown));
  const onArgumentEdit = (callId: string, name: string, value: string): void =>
    setArgumentEdits(
      new Map(argumentEdits).set(callId, new Map(argumentEdits.get(callId)).set(name, value)),
    );
  const onRerun = (callId: string, shown: ShownRun): void => {
    setShownRuns(new Map(shownRuns).set(callId, shown));
    const edits = new Map(argumentEdits);
    edits.delete(callId);
    setArgumentEdits(edits);
  };
  const onWriteReply = (): void => store.writeReply(chatId);

  return (
    <RenderProbe id="ChatMessage">
      <article
        className={row({ role: message.role })}
        aria-label={t('llm.chat.message', { role: roleName })}
        tabIndex={0}
        data-message-id={message.id}
        onKeyDown={onArticleKeyDown}
      >
        <Reasoning candidate={candidate} show={show} />

        <MessageBody
          message={message}
          candidate={candidate}
          content={content}
          diceParts={diceParts}
          show={show}
          streaming={streaming}
          stats={stats}
          editing={editing}
          onEditChange={setEditing}
          onEditSave={onEditSave}
          onEditCancel={onEditCancel}
        />

        <MessageEnd message={message} onRetry={onRetry} canRetry={last && canGenerate} />

        {isRemovable(message, last, beforeSend) ? (
          <button
            type="button"
            className={PLACED_REMOVE}
            aria-label={t('llm.chat.removePlaced')}
            title={t('llm.chat.removePlaced')}
            onClick={() => useChatStore.getState().removeMessage(chatId, message.id)}
          >
            <X className="size-4" aria-hidden />
          </button>
        ) : null}

        <TrimmedNotice
          chatId={chatId}
          trimmed={trimmedOf(candidate, streaming)}
          summarizes={!pane}
        />

        {!pane && isNearLimitShown(message, last, streaming, candidate) ? (
          <NearLimitNotice chatId={chatId} candidate={candidate} />
        ) : null}

        <QuietStepSwitch message={message} quiet={quiet} onStep={step} />

        {isActionsShown(editing, streaming, quiet) ? (
          <MessageActions
            chatId={chatId}
            message={message}
            content={content}
            last={last}
            canGenerate={canGenerate}
            canRollback={canRollback}
            hasStats={figures.length > 0}
            statsOpen={statsOpen}
            generating={generating}
            pane={pane}
            onStep={step}
            onRollback={onRollbackClick}
            onStatsToggle={onStatsToggle}
            onEdit={onEditClick}
            onFork={onForkClick}
            onGenerateStart={onGenerateStart}
            onGenerateEnd={onGenerateEnd}
            onDelete={onDeleteClick}
          />
        ) : null}

        {isStatsShown(statsOpen, figures, streaming) ? (
          <ResponseStatsPanel figures={figures} />
        ) : null}

        <ToolCallImages
          chatId={chatId}
          messageId={message.id}
          calls={toolCalls ?? []}
          shown={shownRuns}
          onShow={onShowRun}
        />
        {toolCalls === undefined ? null : (
          <ToolCallList
            chatId={chatId}
            messageId={message.id}
            calls={toolCalls}
            shown={shownRuns}
            edits={argumentEdits}
            onEdit={onArgumentEdit}
            onRerun={onRerun}
          />
        )}
        <ToolCallGenerateRow chatId={chatId} row={generateRow} />
        <EditCallList chatId={chatId} messageId={message.id} candidate={candidate} last={last} />
        <WriteReplyButton
          message={message}
          candidate={candidate}
          last={last}
          disabled={!canGenerate}
          onClick={onWriteReply}
        />
      </article>
      <PurgeMarker chatId={chatId} messageId={message.id} />
      <CommandNotes chatId={chatId} afterId={message.id} />
    </RenderProbe>
  );
}

function dicePartsOf(
  candidate: Candidate | undefined,
  show: (text: string) => string,
): DiceBodyPart[] | null {
  const parts = diceBodyPartsOf(contentOf(candidate), candidate?.editCalls);
  return parts === null
    ? null
    : parts.map((part) => (part.kind === 'text' ? { ...part, text: show(part.text) } : part));
}

function contentOf(candidate: Candidate | undefined): string {
  return candidate?.content ?? '';
}

function isStreamingCandidate(candidate: Candidate | undefined): boolean {
  return candidate?.end.kind === 'streaming';
}

function figuresOf(
  message: ChatMessage,
  candidate: Candidate | undefined,
  stats: ReturnType<typeof useResponseStats>,
): ReturnType<typeof buildCandidateFigures> {
  if (message.role !== 'assistant' || candidate === undefined) return [];
  return buildCandidateFigures(candidate, liveTiming(stats, candidate.usage));
}

function trimmedOf(candidate: Candidate | undefined, streaming: boolean): number | undefined {
  return streaming ? undefined : candidate?.trimmed;
}

function isNearLimitShown(
  message: ChatMessage,
  last: boolean,
  streaming: boolean,
  candidate: Candidate | undefined,
): boolean {
  return message.role === 'assistant' && last && !streaming && candidate?.trimmed === undefined;
}

function isQuiet(message: ChatMessage, last: boolean, beforeSend: boolean): boolean {
  return beforeSend || (last && message.placed === true);
}

function isRemovable(message: ChatMessage, last: boolean, beforeSend: boolean): boolean {
  return message.placed === true && (last || beforeSend);
}

function isActionsShown(editing: string | null, streaming: boolean, quiet: boolean): boolean {
  return editing === null && !streaming && !quiet;
}

function isStatsShown(
  statsOpen: boolean,
  figures: readonly unknown[],
  streaming: boolean,
): boolean {
  return statsOpen && figures.length > 0 && !streaming;
}

function workflowCallsOf(candidate: Candidate | undefined): readonly ToolCallRecord[] | undefined {
  const calls = candidate?.toolCalls?.filter((call) => !isEditToolName(call.name)) ?? [];
  return calls.length > 0 ? calls : undefined;
}
