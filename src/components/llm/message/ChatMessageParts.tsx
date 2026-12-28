import { cva } from 'class-variance-authority';
import { FileText } from 'lucide-react';

import type { DiceBodyPart } from '@/chat/dice-roll';
import { selectedCandidate } from '@/chat/edit';
import { summaryRange } from '@/chat/summary';
import { isNearInputLimit } from '@/chat/tokens';
import type { Attachment, Candidate, ChatMessage } from '@/chat/types';
import { AssistantText } from '@/components/llm/message/AssistantText';
import { attachmentLabel } from '@/components/llm/message/attachment-label';
import { CitationList } from '@/components/llm/message/CitationList';
import { formatLlmFailure } from '@/components/llm/message/failure-text';
import { ReceivingIndicator } from '@/components/llm/message/ReceivingIndicator';
import type { useResponseStats } from '@/components/llm/message/response-figures';
import { SummarizeButton } from '@/components/llm/prompt/ChatSummaryField';
import { MarkdownText } from '@/components/shared/MarkdownText';
import { useInputLimit } from '@/hooks/chat/use-input-limit';
import { t } from '@/i18n';
import { entryKeyOf } from '@/lib/text-entry';
import { useChatStore } from '@/store/use-chat-store';

const bubble = cva('max-w-full min-w-0 text-sm leading-relaxed break-words', {
  variants: {
    role: {
      user: 'bg-muted rounded-2xl px-3 py-2',
      assistant: 'px-1 py-1',
    },
  },
});

type LiveStats = ReturnType<typeof useResponseStats>;

export interface ReasoningProps {
  readonly candidate: Candidate | undefined;
  readonly show: (text: string) => string;
}

export function Reasoning({ candidate, show }: ReasoningProps): React.ReactElement | null {
  if (candidate === undefined || candidate.reasoning.length === 0) return null;
  return (
    <details className="text-muted-foreground max-w-full px-1 text-xs">
      <summary className="cursor-pointer select-none">{t('llm.chat.reasoning')}</summary>
      <p className="mt-1 border-l-2 pl-2 whitespace-pre-wrap">{show(candidate.reasoning)}</p>
    </details>
  );
}

export interface MessageBodyProps {
  readonly message: ChatMessage;
  readonly candidate: Candidate | undefined;
  readonly content: string;
  readonly diceParts?: readonly DiceBodyPart[] | null;
  readonly show: (text: string) => string;
  readonly streaming: boolean;
  readonly stats: LiveStats;
  readonly editing: string | null;
  readonly onEditChange: (value: string) => void;
  readonly onEditSave: () => void;
  readonly onEditCancel: () => void;
}

export function MessageBody({
  message,
  candidate,
  content,
  diceParts = null,
  show,
  streaming,
  stats,
  editing,
  onEditChange,
  onEditSave,
  onEditCancel,
}: MessageBodyProps): React.ReactElement {
  if (editing !== null) {
    return (
      <MessageEditor
        value={editing}
        onChange={onEditChange}
        onSave={onEditSave}
        onCancel={onEditCancel}
      />
    );
  }
  const citations =
    candidate?.citations === undefined ? null : <CitationList citations={candidate.citations} />;
  return (
    <>
      <div className={bubble({ role: message.role })}>
        <SentAttachments attachments={candidate?.attachments} />
        {message.role === 'assistant' ? (
          <AssistantText
            candidate={candidate}
            content={content}
            diceParts={diceParts}
            show={show}
            streaming={streaming}
          />
        ) : (
          <MarkdownText text={content} />
        )}
        {streaming ? (
          <div className="mt-1">
            <ReceivingIndicator
              since={stats?.sentAt}
              tooling={stats?.tooling === true}
              results={candidate?.citations?.length ?? 0}
            />
          </div>
        ) : null}
      </div>
      {citations}
    </>
  );
}

function SentAttachments({
  attachments,
}: {
  readonly attachments: readonly Attachment[] | undefined;
}): React.ReactElement | null {
  if (attachments === undefined || attachments.length === 0) return null;
  return (
    <ul className="mb-1 flex flex-wrap gap-1">
      {attachments.map((item, index) => (
        <li key={index} className="min-w-0">
          {item.kind === 'image' && item.data !== undefined ? (
            <img
              src={item.data}
              alt={t('llm.chat.sentImage', { index: index + 1 })}
              title={item.name}
              className="max-h-40 max-w-full rounded-lg"
            />
          ) : (
            <SentFileName item={item} />
          )}
        </li>
      ))}
    </ul>
  );
}

function SentFileName({ item }: { readonly item: Attachment }): React.ReactElement {
  const name = attachmentLabel(item);
  if (item.data === undefined) {
    return (
      <span className="text-muted-foreground text-xs break-all">
        {t('llm.chat.removedAttachment', { name })}
      </span>
    );
  }
  return (
    <span className="inline-flex items-start gap-1 text-xs break-all">
      <FileText className="mt-px size-3.5 shrink-0" aria-hidden />
      {name}
    </span>
  );
}

export function TrimmedNotice({
  chatId,
  trimmed,
  summarizes,
}: {
  readonly chatId: string;
  readonly trimmed: number | undefined;
  readonly summarizes: boolean;
}): React.ReactElement | null {
  if (trimmed === undefined) return null;
  return (
    <div className="text-muted-foreground flex max-w-full flex-col items-start gap-0.5 px-1 text-xs">
      <p>{t('llm.summary.trimmed', { count: trimmed })}</p>
      {summarizes ? <SummarizeButton chatId={chatId} /> : null}
    </div>
  );
}

export function NearLimitNotice({
  chatId,
  candidate,
}: {
  readonly chatId: string;
  readonly candidate: Candidate | undefined;
}): React.ReactElement | null {
  const { limit } = useInputLimit();
  const summarizable = useChatStore((store) => {
    const chat = store.chats[chatId];
    return chat !== undefined && summaryRange(chat) !== null;
  });
  if (!summarizable || !isNearInputLimit(candidate, limit)) return null;
  return (
    <div className="text-muted-foreground flex max-w-full flex-col items-start gap-0.5 px-1 text-xs">
      <p>{t('llm.summary.nearLimit')}</p>
      <SummarizeButton chatId={chatId} />
    </div>
  );
}

export function MessageEnd({
  message,
  canRetry,
  onRetry,
}: {
  readonly message: ChatMessage;
  readonly canRetry: boolean;
  readonly onRetry: () => void;
}): React.ReactElement | null {
  const end = selectedCandidate(message)?.end;
  if (end?.kind === 'stopped') {
    return <p className="text-muted-foreground px-1 text-xs">{t('llm.chat.stopped')}</p>;
  }
  if (end?.kind !== 'failed') return null;
  return (
    <div
      role="alert"
      className="border-destructive/40 bg-destructive/10 text-destructive flex max-w-full flex-wrap
        items-center gap-2 rounded-md border px-2 py-1.5 text-xs"
    >
      <span className="min-w-0 flex-1">{formatLlmFailure(end.failure)}</span>
      {canRetry ? (
        <button
          type="button"
          className="border-destructive/40 hover:bg-destructive/15 rounded border px-2 py-0.5"
          onClick={onRetry}
        >
          {t('llm.chat.retry')}
        </button>
      ) : null}
    </div>
  );
}

function MessageEditor({
  value,
  onChange,
  onSave,
  onCancel,
}: {
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly onSave: () => void;
  readonly onCancel: () => void;
}): React.ReactElement {
  const onEditorChange = (event: React.ChangeEvent<HTMLTextAreaElement>): void =>
    onChange(event.target.value);
  const onEditorKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>): void => {
    const key = entryKeyOf(event);
    if (key === 'commit' && !event.shiftKey) {
      event.preventDefault();
      onSave();
    } else if (key === 'cancel') {
      event.preventDefault();
      onCancel();
    }
  };
  return (
    <textarea
      autoFocus
      className="border-input bg-background field-sizing-content max-h-96 min-h-16 w-full rounded-md
        border px-2 py-1.5 text-sm"
      value={value}
      aria-label={t('llm.chat.editField')}
      title={t('llm.chat.editHint')}
      onChange={onEditorChange}
      onKeyDown={onEditorKeyDown}
    />
  );
}
