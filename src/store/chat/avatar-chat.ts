import { attachAvatar } from '@/store/chat/attach-avatar';
import { avatarNameOf, useAvatarsStore } from '@/store/use-avatars-store';
import { useChatStore } from '@/store/use-chat-store';
import { useTabsStore } from '@/store/use-tabs-store';

export async function startChatWithAvatar(image: File): Promise<boolean> {
  const avatars = useAvatarsStore.getState();
  await avatars.ensure();
  const avatar = await avatars.add(image, avatarNameOf(image.name));
  if (avatar === null) return false;
  const chatId = useChatStore.getState().add();
  useChatStore.getState().update(chatId, { imageId: avatar.id });
  useTabsStore.getState().addChatTab(chatId);
  void attachAvatar(chatId);
  return true;
}
