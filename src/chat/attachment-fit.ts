import { documentText } from '@/chat/attachments';
import { appendTurn, isStreaming } from '@/chat/edit';
import {
  calibration,
  estimateMessage,
  IMAGE_TOKENS,
  planSend,
  predictTokens,
  type SendBudget,
  type SendInput,
} from '@/chat/tokens';
import type { Attachment, Chat, ChatMessage } from '@/chat/types';

const PREVIEW_USER_ID = ':preview-user';
const PREVIEW_ASSISTANT_ID = ':preview-assistant';

export type DraftFit =
  | { readonly kind: 'fits' | 'over' | 'blocked' }
  | { readonly kind: 'drops'; readonly count: number };

export const MAX_ATTACHMENTS = 20;

export type AttachError =
  | {
      readonly name: string;
      readonly reason: 'unreadable' | 'too-large' | 'too-many-pixels' | 'over-limit';
    }
  | { readonly reason: 'too-many'; readonly count: number };

export function draftFitOf(
  send: SendInput,
  budget: SendBudget,
  attachments: readonly Attachment[],
): DraftFit {
  if (budget.limit === null) return { kind: 'fits' };
  const attached = attachments.reduce((sum, item) => sum + estimateAttachment(item), 0);
  if (attached > budget.limit) return { kind: 'blocked' };
  const known = calibration(send.chat, send.composition, send.sources);
  const { drop, estimate } = planSend(send, budget, known);
  if (predictTokens(estimate, known) > budget.limit) return { kind: 'over' };
  return drop > 0 ? { kind: 'drops', count: drop } : { kind: 'fits' };
}

export function estimateAttachment(item: Attachment): number {
  if (item.data === undefined) return 0;
  return item.kind === 'image' ? IMAGE_TOKENS : estimateMessage(documentText(item));
}

export function estimateDraft(text: string, attachments: readonly Attachment[]): number {
  return attachments.reduce((sum, item) => sum + estimateAttachment(item), estimateMessage(text));
}

export function previewChatOf(chat: Chat, text: string, attachments: readonly Attachment[]): Chat {
  if (isStreaming(chat)) return chat;
  const typed = text.trim().length > 0 || attachments.length > 0;
  if (typed) {
    const turn = {
      text,
      userId: PREVIEW_USER_ID,
      assistantId: PREVIEW_ASSISTANT_ID,
      attachments,
    };
    return appendTurn(chat, turn);
  }
  return { ...chat, messages: [...chat.messages, previewAssistant()] };
}

function previewAssistant(): ChatMessage {
  return {
    id: PREVIEW_ASSISTANT_ID,
    role: 'assistant',
    candidates: [{ content: '', reasoning: '', end: { kind: 'streaming' } }],
    selected: 0,
  };
}
