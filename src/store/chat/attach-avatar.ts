import { chatImageId } from '@/chat/chat-sources';
import { readAttachedImage } from '@/lib/image-attach';
import { useAvatarsStore } from '@/store/use-avatars-store';
import { useChatStore } from '@/store/use-chat-store';

export async function attachAvatar(chatId: string): Promise<void> {
  const before = useChatStore.getState().chats[chatId];
  const imageId = before === undefined ? null : chatImageId(before);
  if (before === undefined || imageId === null) return;
  await useAvatarsStore.getState().ensure();
  const avatar = useAvatarsStore.getState().avatars[imageId];
  if (avatar === undefined) return;
  const { name, image } = avatar;
  const read = await readAttachedImage(new File([image], name, { type: image.type }));
  const now = useChatStore.getState().chats[chatId];
  if (read?.kind !== 'image' || now === undefined) return;
  if (now.messages.length !== before.messages.length || chatImageId(now) !== imageId) return;
  useChatStore.getState().addDraftAttachments(chatId, [{ kind: 'image', name, data: read.url }]);
}
