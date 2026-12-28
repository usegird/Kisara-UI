import { searchMessages } from '@/chat/search';
import { BROWSER_PLACE, type Chat } from '@/chat/types';
import { matchesAllTerms, searchTerms } from '@/lib/search-terms';
import { yieldToMain } from '@/lib/yield-to-main';
import { loadChatFrom } from '@/store/persist/chat-repo';
import { useChatSearchStore, type ChatSearchResult } from '@/store/use-chat-search-store';
import { useChatStore } from '@/store/use-chat-store';

export interface SearchedChat {
  readonly id: string;
  readonly title: string;
}

const FLUSH_MS = 100;

let current = 0;

export async function startChatSearch(chats: readonly SearchedChat[]): Promise<void> {
  const query = useChatSearchStore.getState().draft.trim();
  const terms = searchTerms(query);
  if (terms.length === 0) {
    clearChatSearch();
    return;
  }
  current += 1;
  const run = current;

  const results: Record<string, ChatSearchResult> = {};
  for (const { id, title } of chats) {
    if (matchesAllTerms(title, terms)) results[id] = { count: 0, hits: [] };
  }
  let failed = 0;
  useChatSearchStore.setState({ query, running: true, results: { ...results }, failed });

  let flushedAt = performance.now();
  for (const { id } of chats) {
    const chat = await readChat(id);
    if (run !== current) return;
    if (chat === 'broken') failed += 1;
    else if (chat !== null) {
      const found = searchMessages(chat, terms);
      if (found.count > 0) results[id] = found;
    }
    if (performance.now() - flushedAt < FLUSH_MS) continue;
    useChatSearchStore.setState({ results: { ...results }, failed });
    await yieldToMain();
    if (run !== current) return;
    flushedAt = performance.now();
  }
  useChatSearchStore.setState({ results: { ...results }, failed, running: false });
}

export function clearChatSearch(): void {
  current += 1;
  useChatSearchStore.setState({ draft: '', query: '', running: false, results: {}, failed: 0 });
}

async function readChat(id: string): Promise<Chat | 'broken' | null> {
  const open = useChatStore.getState().chats[id];
  if (open !== undefined) return open;
  try {
    return await loadChatFrom(id, BROWSER_PLACE);
  } catch {
    return 'broken';
  }
}
