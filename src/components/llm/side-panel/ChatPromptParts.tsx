import { cva } from 'class-variance-authority';
import { useState } from 'react';

import { estimateDraft } from '@/chat/attachment-fit';
import type { LoreLibrary } from '@/chat/chat-sources';
import type { SemanticHits } from '@/chat/semantic';
import type { Attachment } from '@/chat/types';
import { SentContentLink, SentJson } from '@/components/llm/message/SentContentLink';
import { t } from '@/i18n';
import { previewSendRequest, useChatStore } from '@/store/use-chat-store';
import { useSettingsStore } from '@/store/use-settings-store';

const NO_ATTACHMENTS: readonly Attachment[] = [];

const totalTone = cva('', { variants: { over: { true: 'text-destructive', false: '' } } });

export function LastActual({
  count,
  over,
}: {
  readonly count: number | null;
  readonly over: boolean;
}): React.ReactElement | null {
  if (count === null) return null;
  return <span className={totalTone({ over })}>{t('llm.prompt.lastActual', { count })}</span>;
}

export interface SentPreviewProps {
  readonly chatId: string;
  readonly library: LoreLibrary;
  readonly semantic: SemanticHits;
}

export function SentPreview({ chatId, library, semantic }: SentPreviewProps): React.ReactElement {
  'use no memo';
  const [open, setOpen] = useState(false);
  useSettingsStore((state) => state.llmParams);
  useChatStore((state) => state.draftAttachments[chatId]);
  useSettingsStore((state) => state.webSearchOn);
  const request = open ? previewSendRequest(chatId, library, semantic) : null;
  return (
    <div className="flex justify-end px-1">
      <SentContentLink
        label={t('llm.prompt.preview')}
        title={t('llm.prompt.previewTitle')}
        open={open}
        onOpenChange={setOpen}
      >
        <SentJson value={request} className="min-h-0 flex-1" />
      </SentContentLink>
    </div>
  );
}

export function DraftTokens({ chatId }: { readonly chatId: string }): React.ReactElement {
  return <>{useDraftTokens(chatId)}</>;
}

function useDraftTokens(chatId: string): number {
  const text = useChatStore((state) => state.drafts[chatId] ?? '');
  const attachments = useChatStore((state) => state.draftAttachments[chatId] ?? NO_ATTACHMENTS);
  return estimateDraft(text, attachments);
}

export interface PromptTotalProps {
  readonly chatId: string;
  readonly base: number;
  readonly limit: number | null;
  readonly hover: string;
}

export function PromptTotal({ chatId, base, limit, hover }: PromptTotalProps): React.ReactElement {
  const total = base + useDraftTokens(chatId);
  if (limit === null) return <span title={hover}>{t('llm.prompt.total', { count: total })}</span>;
  return (
    <span className={totalTone({ over: total > limit })} title={hover}>
      {t('llm.prompt.totalOfLimit', { count: total, limit })}
    </span>
  );
}
