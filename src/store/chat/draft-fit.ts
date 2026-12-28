import {
  draftFitOf,
  estimateAttachment,
  previewChatOf,
  type DraftFit,
} from '@/chat/attachment-fit';
import { documentSummaryMessages } from '@/chat/attachment-summary';
import type { LoreLibrary } from '@/chat/chat-sources';
import { NO_SEMANTIC_HITS, type SemanticHits } from '@/chat/semantic';
import { estimateMessages, exceedsLimit, type SendInput } from '@/chat/tokens';
import type { Attachment, Chat } from '@/chat/types';
import { currentLlmTarget, type LlmTarget } from '@/store/chat/llm-target';
import {
  currentInputLimit,
  currentLoreLibrary,
  sendMaterials,
  sourcesOf,
  type SendMaterials,
} from '@/store/slices/chat-kit';
import { useLlmProfilesStore } from '@/store/use-llm-profiles-store';
import { useSemanticStore } from '@/store/use-semantic-store';

export interface Draft {
  readonly text: string;
  readonly attachments: readonly Attachment[];
}

interface DraftSend {
  readonly send: SendInput;
  readonly target: LlmTarget;
  readonly materials: SendMaterials;
}

export function draftSendOf(
  chatId: string,
  chat: Chat,
  draft: Draft,
  lore: { readonly library: LoreLibrary; readonly semantic: SemanticHits },
): DraftSend {
  const next = previewChatOf(chat, draft.text, draft.attachments);
  const target = currentLlmTarget();
  const profile = useLlmProfilesStore
    .getState()
    .profiles.find((item) => item.id === target.profileId);
  const materials = sendMaterials(chatId, next, profile?.baseUrl ?? '');
  const sources = sourcesOf(next, lore.library, { semantic: lore.semantic });
  return { send: { chat: next, composition: next.prompt, sources }, target, materials };
}

export function exceedsLimitAlone(item: Attachment): boolean {
  const limit = currentInputLimit();
  if (limit === null) return false;
  if (item.kind === 'image') return estimateAttachment(item) > limit;
  const part = { name: item.name, text: item.data ?? '' };
  return estimateMessages(documentSummaryMessages(part)) > limit;
}

export function currentDraftFit(chatId: string, chat: Chat, draft: Draft): DraftFit {
  const { send, materials } = previewSendOf(chatId, chat, draft);
  return draftFitOf(send, materials.budget(), draft.attachments);
}

export function isTextOverLimit(chatId: string, chat: Chat, text: string): boolean {
  if (currentInputLimit() === null) return false;
  const { send, materials } = previewSendOf(chatId, chat, { text, attachments: [] });
  return exceedsLimit(send, materials.budget());
}

function previewSendOf(chatId: string, chat: Chat, draft: Draft): DraftSend {
  const semantic = useSemanticStore.getState().previews[chatId]?.hits ?? NO_SEMANTIC_HITS;
  const lore = { library: currentLoreLibrary(), semantic };
  return draftSendOf(chatId, chat, draft, lore);
}
