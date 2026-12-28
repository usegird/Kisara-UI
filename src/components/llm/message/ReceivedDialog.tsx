import { FileDown } from 'lucide-react';
import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';

import { RawDataBody } from '@/components/llm/message/RawDataBody';
import { DialogFrame } from '@/components/ui/dialog';
import { t } from '@/i18n';
import { useChatStore } from '@/store/use-chat-store';
import { useReceivedStore, type ReceivedBody } from '@/store/use-received-store';
import { responseKey } from '@/store/use-response-stats-store';

function useCandidates(
  chatId: string,
  messageId: string,
): { readonly count: number; readonly selected: number } {
  return useChatStore(
    useShallow((state) => {
      const message = state.chats[chatId]?.messages.find((item) => item.id === messageId);
      return { count: message?.candidates.length ?? 0, selected: message?.selected ?? 0 };
    }),
  );
}

export function MessageReceivedButton({
  chatId,
  messageId,
  className,
}: {
  readonly chatId: string;
  readonly messageId: string;
  readonly className: string;
}): React.ReactElement | null {
  const { count, selected } = useCandidates(chatId, messageId);
  const bodies = useReceivedStore(
    useShallow((state) =>
      Array.from(
        { length: count },
        (_, index) => state.byKey[responseKey(chatId, messageId, index)],
      ),
    ),
  );
  const [open, setOpen] = useState(false);
  if (bodies.every((body) => body === undefined)) return null;
  return (
    <>
      <button
        type="button"
        className={className}
        aria-label={t('llm.received.open')}
        title={t('llm.received.open')}
        onClick={() => setOpen(true)}
      >
        <FileDown className="size-3.5" aria-hidden />
      </button>
      <DialogFrame
        id="llm-received"
        size="lg"
        movable
        modal={false}
        embeddable={false}
        open={open}
        onOpenChange={setOpen}
        title={t('llm.received.title')}
      >
        {open ? (
          <RawDataBody
            candidates={bodies}
            selected={selected}
            copyLabel={t('llm.received.copy')}
            textOf={textOf}
            noteOf={noteOf}
          />
        ) : null}
      </DialogFrame>
    </>
  );
}

function textOf(body: ReceivedBody): string {
  return body.text;
}

function noteOf(body: ReceivedBody): string | null {
  return body.truncated ? t('llm.received.truncated') : null;
}
