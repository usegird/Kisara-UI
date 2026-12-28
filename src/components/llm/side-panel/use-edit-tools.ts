import { sharedDictionaryIdsOf } from '@/chat/chat-sources';
import { isConsulting } from '@/chat/consult';
import type { Dictionary } from '@/chat/dictionary';
import { chatEditToolsOf, startChatToolOf } from '@/chat/prompt-edit-tool';
import type { Chat } from '@/chat/types';
import type { ToolDefinition } from '@/port/llm-port';
import { useSettingsStore } from '@/store/use-settings-store';

export function useEditTools(
  chat: Chat | undefined,
  dictionaries: Readonly<Record<string, Dictionary>>,
): ToolDefinition[] {
  const on = useSettingsStore((state) => state.chatPromptEditTools);
  const squashed = useSettingsStore((state) => state.squashSystemMessages);
  if (chat === undefined) return [];
  const globals = sharedDictionaryIdsOf(chat).flatMap((id) => {
    const found = dictionaries[id];
    return found === undefined ? [] : [found];
  });
  const edit = chatEditToolsOf({ on, squashed, lorebooks: chat.lorebooks ?? [], globals });
  return isConsulting(chat) ? [...edit, startChatToolOf()] : edit;
}
