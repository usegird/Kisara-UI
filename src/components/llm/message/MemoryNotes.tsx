import { useState } from 'react';
import { useShallow } from 'zustand/shallow';

import type { CommandNote } from '@/chat/command-note';
import { MEMORY_BOOK_ID } from '@/chat/reserved-book';
import { DictionaryDialog } from '@/components/llm/dictionary/DictionaryDialog';
import { formatLlmFailure } from '@/components/llm/message/failure-text';
import { t } from '@/i18n';
import { canUndoMemory, useChatMemoryStore } from '@/store/use-chat-memory-store';
import { useChatStore } from '@/store/use-chat-store';
import { useDictionariesStore } from '@/store/use-dictionaries-store';

type RememberedNote = Extract<CommandNote, { kind: 'remembered' }>;

const LINK = 'hover:text-foreground underline underline-offset-2';

export function MemoryNotes({
  chatId,
  afterId,
}: {
  readonly chatId: string;
  readonly afterId: string | null;
}): React.ReactElement | null {
  const notes = useChatStore(
    useShallow((state) =>
      (state.chats[chatId]?.commandNotes ?? []).filter(
        (note): note is RememberedNote => note.kind === 'remembered' && note.afterId === afterId,
      ),
    ),
  );
  if (notes.length === 0) return null;
  return (
    <>
      {notes.map((note) => (
        <MemoryNote key={note.id} chatId={chatId} note={note} />
      ))}
    </>
  );
}

function MemoryNote({
  chatId,
  note,
}: {
  readonly chatId: string;
  readonly note: RememberedNote;
}): React.ReactElement {
  const [open, setOpen] = useState(false);
  const undo = useChatMemoryStore((state) => state.undos[chatId]);
  const undoable = useDictionariesStore((state) =>
    canUndoMemory(state.dictionaries[MEMORY_BOOK_ID], undo, note.id),
  );
  const stored = useDictionariesStore((state) => state.dictionaries[MEMORY_BOOK_ID] !== undefined);
  return (
    <div className="text-muted-foreground my-1 text-center text-xs">
      <span className="break-words">
        {t('llm.command.note.remembered', {
          titles: note.titles.join(t('llm.command.note.titleSeparator')),
        })}
      </span>
      {undoable ? (
        <button
          type="button"
          className={`${LINK} ml-2`}
          onClick={() => useChatMemoryStore.getState().undo(chatId, note.id)}
        >
          {t('llm.command.note.undo')}
        </button>
      ) : null}
      {stored ? (
        <button type="button" className={`${LINK} ml-2`} onClick={() => setOpen(true)}>
          {t('llm.command.note.open')}
        </button>
      ) : null}
      {open ? <MemoryDialog onClose={() => setOpen(false)} /> : null}
    </div>
  );
}

function MemoryDialog({ onClose }: { readonly onClose: () => void }): React.ReactElement | null {
  const book = useDictionariesStore((state) => state.dictionaries[MEMORY_BOOK_ID]);
  if (book === undefined) return null;
  return (
    <DictionaryDialog
      dictionary={book}
      shared
      onSave={({ entries, scanDepth }) =>
        useDictionariesStore.getState().update(MEMORY_BOOK_ID, { entries, scanDepth })
      }
      onRemove={() => useDictionariesStore.getState().remove(MEMORY_BOOK_ID)}
      onClose={onClose}
    />
  );
}

export function MemoryStateNote({
  chatId,
}: {
  readonly chatId: string;
}): React.ReactElement | null {
  const state = useChatMemoryStore((store) => store.states[chatId]);
  if (state === undefined) return null;
  if (state.kind === 'running') {
    return (
      <p role="status" className="text-muted-foreground my-1 text-center text-xs">
        {t('llm.command.note.remembering')}
      </p>
    );
  }
  return (
    <p role="alert" className="text-destructive my-1 text-center text-xs">
      {t('llm.command.note.rememberFailed', { reason: formatLlmFailure(state.failure) })}
    </p>
  );
}
