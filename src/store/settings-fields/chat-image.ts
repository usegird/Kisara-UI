export {
  CHAT_IMAGE_FOCUS,
  CHAT_IMAGE_SIZE,
  normalizeChatImageFocus,
  normalizeChatImageSize,
} from '@/chat/image-frame';

export type ChatImagePlace = 'left' | 'right' | 'top' | 'aboveInput' | 'background';

export const CHAT_IMAGE_PLACES: readonly ChatImagePlace[] = [
  'left',
  'right',
  'top',
  'aboveInput',
  'background',
];

export const CHAT_MIN_WIDTH = 360;

export const CHAT_SIDE_ROOM = 24;

export const CHAT_AREA_MIN_WIDTH = CHAT_MIN_WIDTH + CHAT_SIDE_ROOM;

export const CHAT_MIN_HEIGHT = 360;

export function normalizeChatImagePlace(value: unknown): ChatImagePlace {
  return CHAT_IMAGE_PLACES.find((place) => place === value) ?? 'right';
}

export type ChatChoicePlace = Exclude<ChatImagePlace, 'background'>;

export function normalizeChatChoicePlace(value: unknown): ChatChoicePlace {
  const place = normalizeChatImagePlace(value);
  return place === 'background' ? 'right' : place;
}
