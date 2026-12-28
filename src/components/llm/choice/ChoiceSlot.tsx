import { cva } from 'class-variance-authority';
import { useState } from 'react';

import type { OfferedChoices } from '@/chat/types';
import { useShownOffered } from '@/components/llm/choice/use-choices';
import { BookDialog } from '@/components/llm/dialogs/BookDialog';
import { ChoiceDialog } from '@/components/llm/dialogs/ChoiceDialog';
import { OfferedChoicesDialog } from '@/components/llm/dialogs/OfferedChoicesDialog';
import { useChoiceDialogsStore } from '@/store/use-choice-dialogs-store';
import { useSettingsStore } from '@/store/use-settings-store';

const slot = cva('pointer-events-none flex min-h-0 flex-col', {
  variants: {
    layout: {
      list: '',
      wrap: 'max-h-[40cqh] w-full max-w-[46rem]',
    },
    shared: { true: 'max-h-1/2 shrink-0', false: '' },
  },
});

interface ChoiceSlotProps {
  readonly chatId: string;
  readonly layout: 'list' | 'wrap';
  readonly shared?: boolean;
  readonly templates?: boolean;
  readonly offered?: boolean;
  readonly books?: readonly string[];
}

const NO_BOOKS: readonly string[] = [];

export function ChoiceSlot({
  chatId,
  layout,
  shared = false,
  templates = true,
  offered,
  books = NO_BOOKS,
}: ChoiceSlotProps): React.ReactElement {
  const shownOffered = useShownOffered(chatId);
  const withOffered = offered ?? shownOffered !== null;
  const templatesFirst = useSettingsStore((state) => state.chatTemplatesFirst);
  const offeredPart =
    withOffered && shownOffered !== null ? (
      <OfferedSlot key="offered" chatId={chatId} layout={layout} offered={shownOffered} />
    ) : null;
  const templatePart = templates ? (
    <TemplatesSlot key="templates" chatId={chatId} layout={layout} shared={shared} />
  ) : null;
  const bookParts = books.map((bookId) => (
    <BookSlot key={`book-${bookId}`} chatId={chatId} bookId={bookId} layout={layout} />
  ));
  const ordered = templatesFirst ? [templatePart, ...bookParts] : [...bookParts, templatePart];
  return <>{[offeredPart, ...ordered]}</>;
}

function OfferedSlot({
  chatId,
  layout,
  offered,
}: {
  readonly chatId: string;
  readonly layout: 'list' | 'wrap';
  readonly offered: OfferedChoices;
}): React.ReactElement {
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  return (
    <>
      <div ref={setHost} className={slot({ layout, shared: false })} />
      {host === null ? null : (
        <OfferedChoicesDialog
          chatId={chatId}
          host={host}
          layout={layout}
          offered={offered}
          onClose={() => useChoiceDialogsStore.getState().closeOffered(chatId, offered)}
        />
      )}
    </>
  );
}

function TemplatesSlot({
  chatId,
  layout,
  shared,
}: {
  readonly chatId: string;
  readonly layout: 'list' | 'wrap';
  readonly shared: boolean;
}): React.ReactElement {
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  return (
    <>
      <div ref={setHost} className={slot({ layout, shared })} />
      {host === null ? null : <ChoiceDialog chatId={chatId} host={host} layout={layout} />}
    </>
  );
}

function BookSlot({
  chatId,
  bookId,
  layout,
}: {
  readonly chatId: string;
  readonly bookId: string;
  readonly layout: 'list' | 'wrap';
}): React.ReactElement {
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  return (
    <>
      <div ref={setHost} className={slot({ layout, shared: false })} />
      {host === null ? null : (
        <BookDialog chatId={chatId} bookId={bookId} host={host} layout={layout} />
      )}
    </>
  );
}
