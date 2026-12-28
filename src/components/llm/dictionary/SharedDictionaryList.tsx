import { AppWindow, Globe, Pencil } from 'lucide-react';
import { useState } from 'react';

import { sharedDictionaryIdsOf } from '@/chat/chat-sources';
import type { Dictionary } from '@/chat/dictionary';
import { withSharedDialog } from '@/chat/outline';
import { DictionaryDialog } from '@/components/llm/dictionary/DictionaryDialog';
import { dialogToggle } from '@/components/llm/prompt/book-row-style';
import { SMALL_ICON_BUTTON } from '@/components/ui/small-button';
import { t } from '@/i18n';
import { useChatStore } from '@/store/use-chat-store';
import { useDictionariesStore } from '@/store/use-dictionaries-store';

const SHARED_MARK = `${SMALL_ICON_BUTTON} bg-muted text-foreground pointer-events-none`;

const NO_IDS: readonly string[] = [];

function setShared(chatId: string, id: string, on: boolean): void {
  const chat = useChatStore.getState().chats[chatId];
  if (chat === undefined) return;
  const ids = sharedDictionaryIdsOf(chat).filter((item) => item !== id);
  const next = on ? [...ids, id] : ids;
  useChatStore.getState().update(chatId, {
    sharedDictionaryIds: next.length > 0 ? next : undefined,
  });
}

function orderedDictionaries(
  dictionaries: Readonly<Record<string, Dictionary>>,
  enabledIds: readonly string[],
): Dictionary[] {
  const enabled = enabledIds.flatMap((id) => {
    const dictionary = dictionaries[id];
    return dictionary === undefined ? [] : [dictionary];
  });
  const rest = Object.values(dictionaries)
    .filter((item) => !enabledIds.includes(item.id))
    .sort((a, b) => a.createdAt - b.createdAt);
  return [...enabled, ...rest];
}

export function SharedDictionaryList({
  chatId,
}: {
  readonly chatId: string;
}): React.ReactElement | null {
  const dictionaries = useDictionariesStore((state) => state.dictionaries);
  const enabledIds = useChatStore((state) => {
    const chat = state.chats[chatId];
    return chat === undefined ? NO_IDS : sharedDictionaryIdsOf(chat);
  });
  const dialogs = useChatStore((state) => state.chats[chatId]?.sharedDialogs);
  const [viewing, setViewing] = useState<string | null>(null);
  const list = orderedDictionaries(dictionaries, enabledIds);
  const viewed = viewing === null ? undefined : dictionaries[viewing];
  if (list.length === 0) return null;
  const onDialog = (id: string, show: boolean): void => {
    const current = useChatStore.getState().chats[chatId]?.sharedDialogs ?? [];
    useChatStore.getState().update(chatId, { sharedDialogs: withSharedDialog(current, id, show) });
  };

  return (
    <>
      {list.map((dictionary) => (
        <DictionaryRow
          key={dictionary.id}
          dictionary={dictionary}
          enabled={enabledIds.includes(dictionary.id)}
          shown={dialogs?.some((item) => item.id === dictionary.id) === true}
          onDialog={(show) => onDialog(dictionary.id, show)}
          onEnable={(on) => setShared(chatId, dictionary.id, on)}
          onView={() => setViewing(dictionary.id)}
        />
      ))}
      {viewed === undefined ? null : (
        <DictionaryDialog
          key={viewed.id}
          dictionary={viewed}
          shared
          onSave={(patch) => useDictionariesStore.getState().update(viewed.id, patch)}
          onRemove={() => useDictionariesStore.getState().remove(viewed.id)}
          onClose={() => setViewing(null)}
        />
      )}
    </>
  );
}

function DictionaryRow({
  dictionary,
  enabled,
  shown,
  onDialog,
  onEnable,
  onView,
}: {
  readonly dictionary: Dictionary;
  readonly enabled: boolean;
  readonly shown: boolean;
  readonly onDialog: (show: boolean) => void;
  readonly onEnable: (on: boolean) => void;
  readonly onView: () => void;
}): React.ReactElement {
  const name = dictionary.name;
  return (
    <div className="flex items-start gap-1 px-1">
      <input
        type="checkbox"
        className="mt-0.5"
        checked={enabled}
        aria-label={t('llm.extension.dictionary.enable', { name })}
        onChange={(event) => onEnable(event.target.checked)}
      />
      <div className="min-w-0 flex-1">
        <p className="truncate">{name}</p>
        <p className="text-muted-foreground truncate">
          {t('llm.extension.dictionary.entries', { count: dictionary.entries.length })}
        </p>
      </div>
      <span className={SHARED_MARK} title={t('llm.prompt.card.sharedLore')}>
        <Globe className="size-3.5" aria-hidden />
      </span>
      {enabled ? (
        <button
          type="button"
          className={dialogToggle({ pressed: shown })}
          aria-label={t('llm.extension.dictionary.dialog', { name })}
          aria-pressed={shown}
          title={t('llm.extension.dictionary.dialog', { name })}
          onClick={() => onDialog(!shown)}
        >
          <AppWindow className="size-3.5" aria-hidden />
        </button>
      ) : null}
      <button
        type="button"
        className={SMALL_ICON_BUTTON}
        aria-label={t('llm.extension.dictionary.view', { name })}
        title={t('llm.extension.dictionary.view', { name })}
        onClick={onView}
      >
        <Pencil className="size-3.5" aria-hidden />
      </button>
    </div>
  );
}
