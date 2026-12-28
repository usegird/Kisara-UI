import type { LoreLibrary } from '@/chat/chat-sources';
import { sameExceptStreamingText } from '@/chat/edit';
import { useInputLimit } from '@/hooks/chat/use-input-limit';
import { useSemanticPreview } from '@/hooks/chat/use-semantic-preview';
import { useStableContent } from '@/hooks/ui/use-stable-content';
import { chatLoreOf, useChatStore } from '@/store/use-chat-store';
import { useDictionariesStore } from '@/store/use-dictionaries-store';

const NO_HITS: ReadonlyMap<string, ReadonlySet<number>> = new Map();

export function useLoreHits(chatId: string): ReadonlyMap<string, ReadonlySet<number>> {
  const chat = useStableContent(
    useChatStore((state) => state.chats[chatId]),
    sameExceptStreamingText,
  );
  const dictionaries = useDictionariesStore((state) => state.dictionaries);
  const loreDraft = useChatStore((state) => state.loreDrafts[chatId] ?? '');
  const semantic = useSemanticPreview(chatId);
  const { context } = useInputLimit();
  if (chat === undefined) return NO_HITS;
  const library: LoreLibrary = { dictionaries };
  return chatLoreOf(chat, library, context, { semantic, draft: loreDraft }).hits;
}
