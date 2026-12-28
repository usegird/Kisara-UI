import { sentItemsOf } from '@/chat/assemble';
import { isConsulting } from '@/chat/consult';
import { editCallResultText, takeEditCalls } from '@/chat/edit-calls';
import { loreBudget } from '@/chat/lore';
import type { PromptSources } from '@/chat/macros';
import { parseDictionaryRead } from '@/chat/prompt-edit-parse';
import { chatEditToolsOf, dictionaryReadText, startChatToolOf } from '@/chat/prompt-edit-tool';
import { lastMessageAsksToRemember } from '@/chat/remember';
import { estimateText } from '@/chat/tokens';
import type { Chat, EditCallRecord, SentItem } from '@/chat/types';
import type { ToolDefinition } from '@/port/llm-port';
import { enabledGlobalDictionaries } from '@/store/chat/edit-context';
import { useSettingsStore } from '@/store/use-settings-store';

export function editToolsFor(chat: Chat): ToolDefinition[] {
  const { chatPromptEditTools, squashSystemMessages } = useSettingsStore.getState();
  const start = isConsulting(chat) ? [startChatToolOf()] : [];
  const edit = chatEditToolsOf({
    on: chatPromptEditTools,
    remembering: lastMessageAsksToRemember(chat),
    squashed: squashSystemMessages,
    lorebooks: chat.lorebooks ?? [],
    globals: enabledGlobalDictionaries(chat),
  });
  return [...edit, ...start];
}

export function sentItemsFor(chat: Chat, sources: PromptSources, drop: number): SentItem[] {
  if (!useSettingsStore.getState().chatPromptEditTools) return [];
  return sentItemsOf(chat, sources, drop);
}

export function editCallReaderOf(
  chat: Chat,
  context: number | null,
): (call: EditCallRecord) => string {
  return (call) =>
    editCallResultText(call, () => {
      const read = parseDictionaryRead(call.arguments);
      if (read === null) return '';
      const books =
        read.scope === 'global' ? enabledGlobalDictionaries(chat) : (chat.lorebooks ?? []);
      const book = books.find((item) => item.name === read.dictionary);
      const budget = loreBudget(context);
      let used = 0;
      const fits = (text: string): boolean => {
        used += estimateText(text);
        return budget === 0 || used <= budget;
      };
      return dictionaryReadText(read.dictionary, book?.entries ?? null, fits, read.entries);
    });
}

export function settleEditCalls(received: Chat, completed: boolean): Chat {
  return completed ? takeEditCalls(received) : received;
}
