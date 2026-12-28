import { ArrowLeftToLine, CirclePlus, FolderOpen } from 'lucide-react';
import { useId, useState } from 'react';

import { EMPTY_CHARACTER } from '@/chat/card';
import { characterOf, chatLorebooks, chatNameSources } from '@/chat/chat-sources';
import { lorebookDictionary } from '@/chat/dictionary';
import { DICTIONARY_FILE_MAX_BYTES, readDictionaryFile } from '@/chat/dictionary-file';
import { isStreaming, sameExceptStreamingText } from '@/chat/edit';
import type { LoreEntry, OwnLorebook } from '@/chat/lore';
import { applyMacros } from '@/chat/macros';
import { withBookDialog } from '@/chat/outline';
import type { CharacterFields, Chat } from '@/chat/types';
import {
  pickDictionaryFiles,
  reportDictionaryImport,
} from '@/components/llm/dictionary/dictionary-files';
import { DictionaryDialog } from '@/components/llm/dictionary/DictionaryDialog';
import { SharedDictionaryList } from '@/components/llm/dictionary/SharedDictionaryList';
import { StepSwitch } from '@/components/llm/message/StepSwitch';
import { BookRow } from '@/components/llm/prompt/BookRow';
import { ContentField } from '@/components/llm/prompt/PromptItemEditor';
import { VariableRows } from '@/components/llm/prompt/VariableRows';
import { useStableContent } from '@/hooks/ui/use-stable-content';
import { t } from '@/i18n';
import { newShortId } from '@/lib/id';
import { readFileText } from '@/lib/read-file';
import { editCharacter } from '@/store/chat/preset-import';
import { promoteLorebook } from '@/store/chat/promote-lorebook';
import { useChatStore } from '@/store/use-chat-store';

const ICON_BUTTON = `text-muted-foreground hover:text-foreground hover:bg-muted inline-flex size-6
  shrink-0 items-center justify-center rounded`;

const HEADER_ICON = `text-muted-foreground hover:text-foreground hover:bg-muted inline-flex size-6
  items-center justify-center rounded disabled:pointer-events-none disabled:opacity-40`;

function Field({
  title,
  actions,
  children,
}: {
  readonly title: string;
  readonly actions?: React.ReactNode;
  readonly children: React.ReactNode;
}): React.ReactElement {
  const id = useId();
  return (
    <section className="flex flex-col gap-1 text-xs" aria-labelledby={id}>
      <div className="flex min-h-6 items-center justify-between gap-2 px-1">
        <h3 id={id} className="font-medium">
          {title}
        </h3>
        {actions === undefined ? null : <div className="flex items-center">{actions}</div>}
      </div>
      {children}
    </section>
  );
}

function GreetingField({
  chat,
  chatId,
  fields,
}: {
  readonly chat: Chat;
  readonly chatId: string;
  readonly fields: CharacterFields;
}): React.ReactElement {
  const greetings = [fields.firstMes, ...fields.alternateGreetings];
  const [at, setAt] = useState(0);
  const [opened, setOpened] = useState(false);
  const count = greetings.length + (opened ? 1 : 0);
  const index = Math.min(at, count - 1);
  const text = greetings[index] ?? '';
  const streaming = isStreaming(chat);

  const write = (next: readonly string[]): void => {
    const [firstMes = '', ...alternateGreetings] = next;
    editCharacter(chatId, { firstMes, alternateGreetings });
  };
  const change = (value: string): void => {
    if (index < greetings.length) {
      write(greetings.map((item, position) => (position === index ? value : item)));
      return;
    }
    if (value.length === 0) return;
    write([...greetings, value]);
    setOpened(false);
  };
  const step = (delta: -1 | 1): void => {
    let next = greetings;
    const target = index + delta;
    if (index >= greetings.length) {
      setOpened(false);
    } else if (index > 0 && text.trim().length === 0) {
      next = greetings.filter((_, position) => position !== index);
      write(next);
    }
    if (target >= next.length) setOpened(true);
    setAt(Math.max(0, target));
  };
  const respond = (): void => {
    const sources = chatNameSources(fields, chat.persona);
    const contents = greetings.map((greeting) => applyMacros(greeting, sources));
    useChatStore.getState().respondWith(chatId, contents, index);
  };

  return (
    <Field
      title={t('llm.prompt.card.greeting')}
      actions={
        <>
          <StepSwitch
            index={index}
            count={count}
            nextDisabled={text.trim().length === 0}
            onStep={step}
          />
          <button
            type="button"
            className={HEADER_ICON}
            disabled={streaming || text.trim().length === 0}
            aria-label={t('llm.prompt.card.respond')}
            title={t('llm.prompt.card.respond')}
            onClick={respond}
          >
            <ArrowLeftToLine className="size-3.5" aria-hidden />
          </button>
        </>
      }
    >
      <ContentField value={text} label={t('llm.prompt.card.greeting')} onChange={change} />
    </Field>
  );
}

function BookField({
  chat,
  chatId,
}: {
  readonly chat: Chat;
  readonly chatId: string;
}): React.ReactElement {
  const [editing, setEditing] = useState<string | null>(null);
  const books = chatLorebooks(chat);
  const write = (next: readonly OwnLorebook[]): void => {
    useChatStore.getState().update(chatId, { lorebooks: next });
  };
  const change = (id: string, patch: Partial<Omit<OwnLorebook, 'id'>>): void => {
    write(books.map((book) => (book.id === id ? { ...book, ...patch } : book)));
  };
  const append = (name: string, entries: readonly LoreEntry[]): string => {
    const id = `lorebook-${newShortId()}`;
    write([...books, { id, name, entries }]);
    return id;
  };
  const create = (): void => {
    setEditing(append(t('llm.extension.dictionary.newName'), []));
  };
  const open = (): void =>
    pickDictionaryFiles(false, async (file) => {
      const text = await readFileText(file, DICTIONARY_FILE_MAX_BYTES);
      if (text === null) {
        reportDictionaryImport({ kind: 'error', fileName: file.name, problem: 'size' });
        return;
      }
      const read = readDictionaryFile(file.name, text);
      if (read.kind === 'error') {
        reportDictionaryImport({ kind: 'error', fileName: file.name, problem: read.problem });
        return;
      }
      append(read.name, read.entries);
      reportDictionaryImport({ kind: 'added', name: read.name, count: read.entries.length });
    });
  const edited = books.find((book) => book.id === editing);

  return (
    <Field title={t('llm.prompt.card.lore')}>
      {books.map((book) => (
        <BookRow
          key={book.id}
          book={book}
          name={book.name || (chat.presetName ?? '')}
          onEnable={(enabled) => change(book.id, { off: enabled ? undefined : true })}
          onDialog={() => write(withBookDialog(books, book.id, book.dialog === undefined))}
          onEdit={() => setEditing(book.id)}
        />
      ))}
      <SharedDictionaryList chatId={chatId} />
      <div className="flex -space-x-1">
        <button
          type="button"
          className={ICON_BUTTON}
          aria-label={t('llm.extension.dictionary.create')}
          title={t('llm.extension.dictionary.create')}
          onClick={create}
        >
          <CirclePlus className="size-3.5" aria-hidden />
        </button>
        <button
          type="button"
          className={ICON_BUTTON}
          aria-label={t('llm.extension.dictionary.import')}
          title={t('llm.extension.dictionary.import')}
          onClick={open}
        >
          <FolderOpen className="size-3.5" aria-hidden />
        </button>
      </div>
      {edited === undefined ? null : (
        <DictionaryDialog
          key={edited.id}
          dictionary={{
            ...lorebookDictionary(edited),
            name: edited.name || (chat.presetName ?? ''),
          }}
          onSave={({ name, entries, scanDepth }) => change(edited.id, { name, entries, scanDepth })}
          onShare={() => promoteLorebook(chatId, edited.id)}
          onRemove={() => write(books.filter((book) => book.id !== edited.id))}
          onClose={() => setEditing(null)}
        />
      )}
    </Field>
  );
}

export function CardFieldsSection({
  chatId,
}: {
  readonly chatId: string;
}): React.ReactElement | null {
  const chat = useStableContent(
    useChatStore((state) => state.chats[chatId]),
    sameExceptStreamingText,
  );
  if (chat === undefined) return null;
  const fields = characterOf(chat) ?? EMPTY_CHARACTER;

  return (
    <div className="flex flex-col gap-3 border-t pt-3">
      <Field title={t('llm.prompt.card.notes')}>
        <ContentField
          value={fields.creatorNotes}
          label={t('llm.prompt.card.notes')}
          onChange={(creatorNotes) => editCharacter(chatId, { creatorNotes })}
        />
      </Field>
      <GreetingField key={chatId} chat={chat} chatId={chatId} fields={fields} />
      <VariableRows chatId={chatId} fields={fields} />
      <BookField chat={chat} chatId={chatId} />
    </div>
  );
}
