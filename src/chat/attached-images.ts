import { selectedCandidate } from '@/chat/edit';
import { RECEIVED_IMAGE_LIMIT } from '@/chat/tool-results';
import type { Chat } from '@/chat/types';

export const ATTACHED_REFERENCE_PREFIX = 'attached/';

interface AttachedImage {
  readonly reference: string;
  readonly url: string;
}

export function attachedImages(chat: Chat): AttachedImage[] {
  const attached = chat.messages
    .flatMap((message) =>
      message.role === 'user' ? (selectedCandidate(message)?.attachments ?? []) : [],
    )
    .filter((item) => item.kind === 'image');
  const images = attached.flatMap(({ data }, index) =>
    data === undefined
      ? []
      : [{ reference: `${ATTACHED_REFERENCE_PREFIX}${String(index + 1)}`, url: data }],
  );
  return images.slice(-RECEIVED_IMAGE_LIMIT);
}
