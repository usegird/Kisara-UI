import { FileJson } from 'lucide-react';
import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';

import { shortenDataUrl } from '@/components/llm/message/data-url-text';
import { RawDataBody } from '@/components/llm/message/RawDataBody';
import { DialogFrame } from '@/components/ui/dialog';
import { t } from '@/i18n';
import { useChatStore } from '@/store/use-chat-store';
import { responseKey } from '@/store/use-response-stats-store';
import {
  callRequestKey,
  useSentRequestsStore,
  type SentRequest,
} from '@/store/use-sent-requests-store';

export interface MessageSentRequestButtonProps {
  readonly chatId: string;
  readonly messageId: string;
  readonly className: string;
}

function useReply(
  chatId: string,
  messageId: string,
): { readonly id: string; readonly count: number; readonly selected: number } | null {
  return useChatStore(
    useShallow((state) => {
      const messages = state.chats[chatId]?.messages ?? [];
      const next = messages[messages.findIndex((item) => item.id === messageId) + 1];
      return next?.role === 'assistant'
        ? { id: next.id, count: next.candidates.length, selected: next.selected }
        : null;
    }),
  );
}

export function MessageSentRequestButton({
  chatId,
  messageId,
  className,
}: MessageSentRequestButtonProps): React.ReactElement | null {
  const reply = useReply(chatId, messageId);
  const requests = useSentRequestsStore(
    useShallow((state) =>
      reply === null
        ? []
        : Array.from(
            { length: reply.count },
            (_, index) => state.byKey[responseKey(chatId, reply.id, index)],
          ),
    ),
  );
  if (reply === null || requests.every((request) => request === undefined)) return null;
  return (
    <SentRequestOpener className={className} candidates={requests} selected={reply.selected} />
  );
}

export interface CallSentRequestButtonProps {
  readonly chatId: string;
  readonly callId: string;
  readonly className: string;
}

export function CallSentRequestButton({
  chatId,
  callId,
  className,
}: CallSentRequestButtonProps): React.ReactElement | null {
  const requests = useSentRequestsStore((state) => state.byKey[callRequestKey(chatId, callId)]);
  if (requests === undefined) return null;
  return <SentRequestOpener className={className} candidates={[requests]} selected={0} />;
}

function SentRequestOpener({
  className,
  candidates,
  selected,
}: {
  readonly className: string;
  readonly candidates: readonly (readonly SentRequest[] | undefined)[];
  readonly selected: number;
}): React.ReactElement {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className={className}
        aria-label={t('llm.sentRequest.open')}
        title={t('llm.sentRequest.open')}
        onClick={() => setOpen(true)}
      >
        <FileJson className="size-3.5" aria-hidden />
      </button>
      <DialogFrame
        id="llm-sent-request"
        size="lg"
        movable
        modal={false}
        embeddable={false}
        open={open}
        onOpenChange={setOpen}
        title={t('llm.sentRequest.title')}
      >
        {open ? (
          <RawDataBody
            candidates={candidates}
            selected={selected}
            copyLabel={t('llm.sentRequest.copy')}
            textOf={bodyOf}
            shownTextOf={prettyBodyOf}
          />
        ) : null}
      </DialogFrame>
    </>
  );
}

function bodyOf(request: SentRequest): string {
  return request.body;
}

function prettyBodyOf(request: SentRequest): string {
  return JSON.stringify(JSON.parse(request.body), shortenDataUrl, 2);
}
