import { create } from 'zustand';

import type { AttachError } from '@/chat/attachment-fit';
import type { LoreLibrary } from '@/chat/chat-sources';
import type { SemanticHits } from '@/chat/semantic';
import { planSend } from '@/chat/tokens';
import type {
  Attachment,
  Chat,
  ChatPlace,
  ChatSummary,
  ChoiceAreaState,
  EditCallState,
  PromptComposition,
  ToolCallGeneration,
  ToolCallState,
} from '@/chat/types';
import type { ChatCompletionRequest, LlmFailure } from '@/port/llm-port';
import { draftSendOf } from '@/store/chat/draft-fit';
import { createChatDraftSlice } from '@/store/slices/chat-drafts';
import { refreshLoreDraft, requestOf } from '@/store/slices/chat-kit';
import { createChatMessageSlice } from '@/store/slices/chat-messages';
import { createChatOpenSlice } from '@/store/slices/chat-open';
import { createChatSendSlice } from '@/store/slices/chat-send';

export {
  canSend,
  chatLoreOf,
  chatSizeLevelOf,
  currentSummaryLimit,
  isBlocked,
  provideChatTools,
  receiveFreshToolCalls,
  sourcesOf,
  startResponseRecord,
} from '@/store/slices/chat-kit';

type ChatSaveState = 'saved' | 'unsaved' | 'full';

export type ChatPending =
  | { readonly kind: 'loading' }
  | {
      readonly kind: 'waiting';
      readonly baseUrl: string;
      readonly both?: boolean;
      readonly reason?: string;
    }
  | { readonly kind: 'elsewhere' }
  | { readonly kind: 'missing' }
  | { readonly kind: 'broken' }
  | { readonly kind: 'failed' };

export interface ToolCallAttempt {
  readonly id: string;
  readonly generation: ToolCallGeneration;
  readonly text: string;
}

export interface ChatState {
  readonly chats: Readonly<Record<string, Chat>>;
  readonly places: Readonly<Record<string, ChatPlace>>;
  readonly saveStates: Readonly<Record<string, ChatSaveState>>;
  readonly pending: Readonly<Record<string, ChatPending>>;
  readonly nearFull: boolean;
  readonly drafts: Readonly<Record<string, string>>;
  readonly draftAttachments: Readonly<Record<string, readonly Attachment[]>>;
  readonly attachErrors: Readonly<Record<string, readonly AttachError[]>>;
  readonly loreDrafts: Readonly<Record<string, string>>;

  readonly add: () => string;
  readonly put: (chatId: string, chat: Chat, place?: ChatPlace) => void;
  readonly setPending: (chatId: string, pending: ChatPending | null) => void;
  readonly unload: (chatId: string) => void;
  readonly setPlace: (chatId: string, place: ChatPlace) => void;
  readonly setSaveState: (chatId: string, state: ChatSaveState) => void;
  readonly setNearFull: (nearFull: boolean) => void;
  readonly update: (chatId: string, patch: Partial<Omit<Chat, 'messages'>>) => void;
  readonly applySummary: (chatId: string, summary: ChatSummary) => void;
  readonly updatePrompt: (
    chatId: string,
    edit: (composition: PromptComposition) => PromptComposition | null,
  ) => void;
  readonly setChoiceArea: (chatId: string, state: ChoiceAreaState | null) => void;
  readonly setDraft: (chatId: string, text: string) => void;
  readonly addDraftAttachments: (chatId: string, attachments: readonly Attachment[]) => void;
  readonly setAttachErrors: (chatId: string, errors: readonly AttachError[]) => void;
  readonly removeDraftAttachment: (chatId: string, index: number) => void;
  readonly replaceDraftAttachment: (chatId: string, from: Attachment, to: Attachment) => boolean;
  readonly send: (chatId: string) => void;
  readonly regenerate: (chatId: string) => void;
  readonly retry: (chatId: string) => void;
  readonly writeReply: (chatId: string) => void;
  readonly approveRead: (chatId: string, messageId: string, callId: string) => void;
  readonly continueRounds: (chatId: string) => void;
  readonly endRounds: (chatId: string) => void;
  readonly unpurge: (chatId: string) => void;
  readonly rollback: (chatId: string, messageId: string) => void;
  readonly stop: (chatId: string) => void;
  readonly clear: (chatId: string) => void;
  readonly selectCandidate: (chatId: string, messageId: string, index: number) => void;
  readonly updateMessage: (chatId: string, messageId: string, content: string) => void;
  readonly removeMessage: (chatId: string, messageId: string) => void;
  readonly respondWith: (
    chatId: string,
    contents: readonly string[],
    selected: number,
    top?: boolean,
  ) => void;
  readonly setEditCall: (
    chatId: string,
    messageId: string,
    callId: string,
    state: EditCallState,
  ) => void;
  readonly setToolCall: (
    chatId: string,
    messageId: string,
    callId: string,
    state: ToolCallState,
  ) => void;
  readonly requestToolCall: (
    chatId: string,
    messageId: string,
    name: string,
  ) => Promise<
    | { readonly ok: true; readonly callIds: readonly string[] }
    | {
        readonly ok: false;
        readonly failure: LlmFailure;
        readonly attempt?: ToolCallAttempt | undefined;
      }
  >;
  readonly restartToolCall: (
    chatId: string,
    messageId: string,
    callId: string,
    args: string,
  ) => void;
}

export const useChatStore = create<ChatState>()((...store) => ({
  chats: {},
  places: {},
  saveStates: {},
  pending: {},
  nearFull: false,
  drafts: {},
  draftAttachments: {},
  attachErrors: {},
  loreDrafts: {},
  ...createChatOpenSlice(...store),
  ...createChatDraftSlice(...store),
  ...createChatSendSlice(...store),
  ...createChatMessageSlice(...store),
}));

export function previewSendRequest(
  chatId: string,
  library: LoreLibrary,
  semantic: SemanticHits,
): ChatCompletionRequest | null {
  const state = useChatStore.getState();
  const chat = state.chats[chatId];
  if (chat === undefined) return null;
  const draft = {
    text: state.drafts[chatId] ?? '',
    attachments: state.draftAttachments[chatId] ?? [],
  };
  const { send, target, materials } = draftSendOf(chatId, chat, draft, { library, semantic });
  const drop = planSend(send, materials.budget()).drop;
  return requestOf(send.chat, target, send.sources, { materials, drop });
}

export function refreshLorePreview(chatId: string): void {
  refreshLoreDraft(useChatStore.getState, useChatStore.setState, chatId);
}
