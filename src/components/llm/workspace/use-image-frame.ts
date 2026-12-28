import type { ChatImageFrame } from '@/chat/image-frame';
import type { Avatar } from '@/chat/types';
import { useAvatarsStore } from '@/store/use-avatars-store';
import { useChatStore } from '@/store/use-chat-store';
import { useSettingsStore } from '@/store/use-settings-store';

export function useImageFrame(chatId: string): ChatImageFrame {
  const imageId = useChatStore((state) => state.chats[chatId]?.imageId ?? null);
  const own = useAvatarsStore((state) =>
    imageId === null ? undefined : state.avatars[imageId]?.frame,
  );
  const width = useSettingsStore((state) => state.chatImageWidth);
  const height = useSettingsStore((state) => state.chatImageHeight);
  const focusX = useSettingsStore((state) => state.chatImageFocusX);
  const focusY = useSettingsStore((state) => state.chatImageFocusY);
  return own ?? { width, height, focusX, focusY };
}

export function currentImageFrame(chatId: string): ChatImageFrame {
  const avatar = avatarOf(chatId);
  if (avatar?.frame !== undefined) return avatar.frame;
  const { chatImageWidth, chatImageHeight, chatImageFocusX, chatImageFocusY } =
    useSettingsStore.getState();
  return {
    width: chatImageWidth,
    height: chatImageHeight,
    focusX: chatImageFocusX,
    focusY: chatImageFocusY,
  };
}

export function setImageFrame(chatId: string, patch: Partial<ChatImageFrame>): void {
  const next = { ...currentImageFrame(chatId), ...patch };
  const avatar = avatarOf(chatId);
  if (avatar !== undefined) {
    useAvatarsStore.getState().setFrame(avatar.id, next);
    return;
  }
  const settings = useSettingsStore.getState();
  settings.setChatImageSize(next.width, next.height);
  settings.setChatImageFocus(next.focusX, next.focusY);
}

function avatarOf(chatId: string): Avatar | undefined {
  const imageId = useChatStore.getState().chats[chatId]?.imageId ?? null;
  return imageId === null ? undefined : useAvatarsStore.getState().avatars[imageId];
}
