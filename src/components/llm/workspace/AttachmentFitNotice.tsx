import { FileText, Loader2, Square } from 'lucide-react';

import { MAX_ATTACHMENTS, type AttachError, type DraftFit } from '@/chat/attachment-fit';
import type { Attachment } from '@/chat/types';
import { formatLlmFailure } from '@/components/llm/message/failure-text';
import { SummarizeButton } from '@/components/llm/prompt/ChatSummaryField';
import { t } from '@/i18n';
import { formatNumber } from '@/i18n/format';
import { IMAGE_MAX_MEGAPIXELS } from '@/lib/file-size';
import { guardPress } from '@/lib/press-guard';
import { TEXT_FILE_MAX_CHARS, TEXT_FILE_MAX_MEGABYTES } from '@/lib/text-attach';
import { isSummarizable, useAttachmentSummaryStore } from '@/store/use-attachment-summary-store';
import { useChatStore } from '@/store/use-chat-store';

const PERCENT = 100;

const TEXT_BUTTON = `text-foreground inline-flex items-center gap-1 rounded-sm px-1 py-0.5 underline
  underline-offset-2 hover:opacity-80`;

export interface AttachmentFitNoticeProps {
  readonly chatId: string;
  readonly attachments: readonly Attachment[];
  readonly fit: DraftFit | null;
}

export function AttachmentFitNotice({
  chatId,
  attachments,
  fit,
}: AttachmentFitNoticeProps): React.ReactElement | null {
  const summary = useAttachmentSummaryStore((state) => state.states[chatId]);
  const exceeded = fit !== null && fit.kind !== 'fits';
  if (attachments.length === 0 || (!exceeded && summary === undefined)) return null;
  return (
    <div className="flex flex-wrap items-center gap-x-2 px-[13px] pb-1.5 text-xs">
      <FitMessage fit={fit} />
      {summary?.kind === 'running' ? (
        <SummaryProgress chatId={chatId} progress={summary.progress} />
      ) : (
        <SummarizeFilesButton chatId={chatId} attachments={attachments} />
      )}
      {fit?.kind === 'drops' ? (
        <SummarizeButton chatId={chatId} label={t('llm.chat.summarizeHistory')} />
      ) : null}
      {summary?.kind === 'failed' ? (
        <span role="alert" className="text-destructive min-w-0">
          {formatLlmFailure(summary.failure)}
        </span>
      ) : null}
    </div>
  );
}

export function AttachErrors({ chatId }: { readonly chatId: string }): React.ReactElement | null {
  const errors = useChatStore((state) => state.attachErrors[chatId]);
  if (errors === undefined) return null;
  return (
    <ul role="alert" className="text-destructive px-[13px] pb-1.5 text-xs">
      {errors.map((error) => (
        <li key={error.reason === 'too-many' ? error.reason : error.name} className="wrap-anywhere">
          {attachErrorText(error)}
        </li>
      ))}
    </ul>
  );
}

function attachErrorText(error: AttachError): string {
  if (error.reason === 'too-many') {
    return t('llm.chat.tooManyFiles', { count: error.count, limit: MAX_ATTACHMENTS });
  }
  const { name, reason } = error;
  if (reason === 'too-many-pixels') {
    return t('llm.chat.tooManyPixels', { name, megapixels: IMAGE_MAX_MEGAPIXELS });
  }
  if (reason === 'unreadable') return t('llm.chat.unreadableFile', { name });
  if (reason === 'over-limit') return t('llm.chat.fileOverLimit', { name });
  const chars = formatNumber(TEXT_FILE_MAX_CHARS);
  return t('llm.chat.tooLargeFile', { name, megabytes: TEXT_FILE_MAX_MEGABYTES, chars });
}

function FitMessage({ fit }: { readonly fit: DraftFit | null }): React.ReactElement | null {
  if (fit?.kind === 'blocked') {
    return (
      <p role="status" className="text-destructive">
        {t('llm.chat.overLimit')}
      </p>
    );
  }
  if (fit?.kind === 'over') {
    return (
      <p role="status" className="text-caution">
        {t('llm.chat.mayExceedLimit')}
      </p>
    );
  }
  if (fit?.kind !== 'drops') return null;
  return (
    <p role="status" className="text-muted-foreground">
      {t('llm.chat.dropsHistory', { count: fit.count })}
    </p>
  );
}

function SummaryProgress({
  chatId,
  progress,
}: {
  readonly chatId: string;
  readonly progress: number;
}): React.ReactElement {
  const onStop = (): void => useAttachmentSummaryStore.getState().stop(chatId);
  return (
    <span className="text-muted-foreground inline-flex items-center gap-1">
      <Loader2 className="size-3.5 shrink-0 motion-safe:animate-spin" aria-hidden />
      {t('llm.chat.summarizingFiles', { percent: Math.floor(progress * PERCENT) })}
      <button type="button" className={TEXT_BUTTON} onClick={onStop}>
        <Square className="size-3 shrink-0" aria-hidden />
        {t('llm.chat.stop')}
      </button>
    </span>
  );
}

function SummarizeFilesButton({
  chatId,
  attachments,
}: {
  readonly chatId: string;
  readonly attachments: readonly Attachment[];
}): React.ReactElement | null {
  if (!attachments.some(isSummarizable)) return null;
  const onSummarize = guardPress(
    `attachment-summary:${chatId}`,
    () => void useAttachmentSummaryStore.getState().summarize(chatId),
  );
  return (
    <button type="button" className={TEXT_BUTTON} onClick={onSummarize}>
      <FileText className="size-3.5 shrink-0" aria-hidden />
      {t('llm.chat.summarizeFiles')}
    </button>
  );
}
