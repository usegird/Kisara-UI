import { macroSourcesOf, sharedDictionaryIdsOf } from '@/chat/chat-sources';
import type { Dictionary } from '@/chat/dictionary';
import { applyMacros } from '@/chat/macros';
import type { EditContext } from '@/chat/prompt-edit';
import type { Chat } from '@/chat/types';
import { newShortId } from '@/lib/id';
import { useDictionariesStore } from '@/store/use-dictionaries-store';

const DATE_DIGITS = 2;

export function editContextOf(chat: Chat, itemIdAt: (index: number) => string | null): EditContext {
  const named = chat.character?.name.trim() ?? '';
  const sources = macroSourcesOf(chat);
  return {
    newId: () => `item-${newShortId()}`,
    lorebookName: named.length > 0 ? named : chat.name,
    itemIdAt,
    expand: (text) => applyMacros(text, sources),
    memory: { today: todayText(new Date()) },
  };
}

export function enabledGlobalDictionaries(chat: Chat): Dictionary[] {
  const { dictionaries } = useDictionariesStore.getState();
  return sharedDictionaryIdsOf(chat).flatMap((id) => {
    const found = dictionaries[id];
    return found === undefined ? [] : [found];
  });
}

export function todayText(now: Date): string {
  const pad = (value: number): string => String(value).padStart(DATE_DIGITS, '0');
  return `${String(now.getFullYear())}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}
