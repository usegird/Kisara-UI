import { ATTACHED_REFERENCE_PREFIX, attachedImages } from '@/chat/attached-images';
import { stripExpressionChunks } from '@/chat/avatar-expression';
import { chatImageId } from '@/chat/chat-sources';
import { receivedImages } from '@/chat/tool-results';
import type { Chat } from '@/chat/types';
import { imageFileValue } from '@/graph/image-options';
import {
  AVATAR_REFERENCE,
  imageArguments,
  withArgumentValue,
  type ArgumentValues,
  type ToolArgument,
} from '@/graph/workflow-tool';
import { t } from '@/i18n';
import { dataUrlToBlob } from '@/lib/data-url';
import { sha256Hex } from '@/lib/digest';
import { compositeKey } from '@/lib/own-key';
import { formatComfyFailure } from '@/queue/comfy-failure-text';
import { comfyPort } from '@/store/ports/comfy-port';
import { avatarImageOf } from '@/store/use-avatars-store';
import { useChatStore } from '@/store/use-chat-store';

const SUBFOLDER = 'kisara';

const ATTACHED_FILE_PREFIX = 'attached';

const HASH_LENGTH = 16;

const placed = new Map<string, string>();

export function imageReferences(chat: Chat | undefined): string[] {
  if (chat === undefined) return [AVATAR_REFERENCE];
  return [
    AVATAR_REFERENCE,
    ...attachedImages(chat).map((image) => image.reference),
    ...receivedImages(chat).map((image) => image.reference),
  ];
}

function avatarOf(chat: Chat | undefined): Blob | null {
  return chat === undefined ? null : avatarImageOf(chatImageId(chat));
}

function extensionOf(type: string): string {
  if (type === 'image/jpeg') return 'jpg';
  if (type === 'image/webp') return 'webp';
  return 'png';
}

async function place(baseUrl: string, image: Blob, prefix: string): Promise<string> {
  const hash = (await sha256Hex(image)).slice(0, HASH_LENGTH);
  const key = compositeKey(baseUrl, hash);
  const known = placed.get(key);
  if (known !== undefined) return known;
  const file = new File([image], `${prefix}-${hash}.${extensionOf(image.type)}`, {
    type: image.type,
  });
  const value = await comfyPort().inputImages.uploadTemp(baseUrl, file, SUBFOLDER);
  placed.set(key, value);
  return value;
}

type PlacedValue =
  { readonly ok: true; readonly value: string } | { readonly ok: false; readonly message: string };

async function valueOf(
  chat: Chat | undefined,
  baseUrl: string,
  reference: string,
): Promise<PlacedValue> {
  const missing = { ok: false, message: t('llm.tool.noImage', { name: reference }) } as const;
  if (reference.startsWith(ATTACHED_REFERENCE_PREFIX)) {
    const found = chat === undefined ? undefined : attachedImageOf(chat, reference);
    if (found === undefined) return missing;
    return placedValueOf(baseUrl, found, ATTACHED_FILE_PREFIX);
  }
  if (reference !== AVATAR_REFERENCE) {
    const received = chat === undefined ? undefined : receivedImages(chat);
    const found = received?.find((image) => image.reference === reference);
    return found === undefined ? missing : { ok: true, value: imageFileValue(found.file) };
  }
  const avatar = avatarOf(chat);
  if (avatar === null) return missing;
  const image = await stripExpressionChunks(avatar).catch(() => avatar);
  return placedValueOf(baseUrl, image, AVATAR_REFERENCE);
}

async function placedValueOf(baseUrl: string, image: Blob, prefix: string): Promise<PlacedValue> {
  try {
    return { ok: true, value: await place(baseUrl, image, prefix) };
  } catch (error) {
    return {
      ok: false,
      message: t('llm.tool.uploadFailedReason', { error: formatComfyFailure(error) }),
    };
  }
}

function attachedImageOf(chat: Chat, reference: string): Blob | undefined {
  const found = attachedImages(chat).find((image) => image.reference === reference);
  return found === undefined ? undefined : (dataUrlToBlob(found.url) ?? undefined);
}

type PlacedValues =
  | { readonly ok: true; readonly values: ArgumentValues }
  | { readonly ok: false; readonly message: string };

export async function placeArgumentImages(
  chatId: string,
  baseUrl: string,
  args: readonly ToolArgument[],
  values: ArgumentValues,
): Promise<PlacedValues> {
  let next = values;
  const chat = useChatStore.getState().chats[chatId];
  for (const { nodeId, input, reference } of imageArguments(args, values)) {
    const value = await valueOf(chat, baseUrl, reference);
    if (!value.ok) return value;
    next = withArgumentValue(next, nodeId, input, value.value);
  }
  return { ok: true, values: next };
}

export function forgetPlacedImages(): void {
  placed.clear();
}
