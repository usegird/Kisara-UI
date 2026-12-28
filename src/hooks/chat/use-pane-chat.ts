import { useChatStore } from '@/store/use-chat-store';

export function useIsPaneChat(chatId: string): boolean {
  return useChatStore((state) => state.chats[chatId]?.workflowTabId !== undefined);
}
