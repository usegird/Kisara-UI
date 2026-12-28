import { create } from 'zustand';

import { withAttachmentReplaced } from '@/chat/attachments';
import { endpointOf } from '@/chat/connection-profile';
import { isStreaming } from '@/chat/edit';
import type { PromptSources } from '@/chat/macros';
import { buildSummaryRequest } from '@/chat/request';
import { textWithDelta } from '@/chat/stream-receive';
import {
  fitSummaryRange,
  oversizedDocument,
  summaryMessages,
  summaryRange,
  summarySourceLength,
  textLength,
  type SummaryFit,
  type SummaryRange,
} from '@/chat/summary';
import { fitsSummaryLimit, summaryContentOf, summaryInChatRequest } from '@/chat/summary-in-chat';
import { calibration } from '@/chat/tokens';
import type { Attachment, Chat, ConnectionProfile } from '@/chat/types';
import type { ChatCompletionRequest, LlmFailure, LlmResult } from '@/port/llm-port';
import { currentLlmTarget, learnOverflow, type LlmTarget } from '@/store/chat/llm-target';
import { summarizeDocument } from '@/store/chat/summarize-document';
import { llmPort } from '@/store/ports/llm-port';
import { sendMaterials } from '@/store/slices/chat-kit';
import {
  currentSummaryLimit,
  sourcesOf,
  startResponseRecord,
  useChatStore,
} from '@/store/use-chat-store';
import { useLlmProfilesStore } from '@/store/use-llm-profiles-store';
import { useSettingsStore } from '@/store/use-settings-store';

type ChatSummaryState =
  { readonly kind: 'running' } | { readonly kind: 'failed'; readonly failure: LlmFailure };

interface ChatSummaryStoreState {
  readonly states: Readonly<Record<string, ChatSummaryState>>;
  readonly summarize: (chatId: string, request?: string) => Promise<SummaryOutcome>;
}

export type SummaryOutcome =
  | { readonly kind: 'done'; readonly from: number; readonly to: number }
  | { readonly kind: 'nothing' }
  | { readonly kind: 'skipped' };

const NOTHING: SummaryOutcome = { kind: 'nothing' };
const SKIPPED: SummaryOutcome = { kind: 'skipped' };

const controllers = new Map<string, AbortController>();

export function canSummarize(chatId: string): boolean {
  const chat = useChatStore.getState().chats[chatId];
  if (chat === undefined || isStreaming(chat) || controllers.has(chatId)) return false;
  return summaryRange(chat) !== null;
}

export const useChatSummaryStore = create<ChatSummaryStoreState>()((set, get) => {
  const put = (chatId: string, state: ChatSummaryState | null): void => {
    const states = { ...get().states };
    if (state === null) delete states[chatId];
    else states[chatId] = state;
    set({ states });
  };
  const giveUp = (chatId: string, failure: LlmFailure): SummaryOutcome => {
    put(chatId, failure.kind === 'stopped' ? null : { kind: 'failed', failure });
    return SKIPPED;
  };

  return {
    states: {},

    summarize: async (chatId, request) => {
      const chat = useChatStore.getState().chats[chatId];
      const target = currentLlmTarget();
      if (chat === undefined) return SKIPPED;
      const range = summaryRange(chat);
      if (range === null) return NOTHING;
      if (!canSummarize(chatId)) return SKIPPED;
      const profile = profileOf(target);
      if (profile === undefined || target.model.trim().length === 0) {
        return giveUp(chatId, { kind: 'not-found' });
      }
      const sources = sourcesOf(chat);
      const ratio = calibration(chat, chat.prompt, sources).ratio;
      const fit = { limit: currentSummaryLimit(), ratio, request };
      const controller = new AbortController();
      controllers.set(chatId, controller);
      put(chatId, { kind: 'running' });
      const answered = await askForSummary(
        chatId,
        { chat, sources, range, fit },
        { target, profile },
        controller.signal,
      );
      if (controllers.get(chatId) === controller) controllers.delete(chatId);
      if ('failure' in answered) return giveUp(chatId, answered.failure);
      const { fitted, text, response } = answered;
      const upTo = chat.messages[fitted.to - 1]?.id;
      const from = summarySourceLength(chat, fitted);
      const content = summaryContentOf(text);
      const current = useChatStore.getState().chats[chatId];
      if (upTo === undefined || current?.messages.some(({ id }) => id === upTo) !== true) {
        put(chatId, null);
        return SKIPPED;
      }
      if (content.length === 0) return giveUp(chatId, { kind: 'bad-response' });
      useChatStore.getState().applySummary(chatId, { content, upTo, response });
      put(chatId, null);
      return { kind: 'done', from, to: textLength(content) };
    },
  };
});

interface SummaryTarget {
  readonly target: LlmTarget;
  readonly profile: ConnectionProfile;
}

interface SummaryReply {
  readonly result: LlmResult<null>;
  readonly text: string;
  readonly response: ReturnType<ReturnType<typeof startResponseRecord>['finish']>;
}

type SummaryAnswer =
  | (Pick<SummaryReply, 'text' | 'response'> & { readonly fitted: SummaryRange })
  | { readonly failure: LlmFailure };

async function askForSummary(
  chatId: string,
  job: SummaryJob,
  to: SummaryTarget,
  signal: AbortSignal,
): Promise<SummaryAnswer> {
  const inChat = await askInChat(chatId, job, to, signal);
  if (inChat !== null) return answerOf(inChat, job.range);
  const fit = { ...job.fit, limit: currentSummaryLimit() };
  const current = { ...job, fit };
  const long = longDocumentOf(current);
  const prepared =
    long === null ? current : await withShortDocuments(chatId, current, long, signal);
  if ('kind' in prepared) return { failure: prepared };
  const { chat, sources, range } = prepared;
  const fitted = fitSummaryRange(chat, sources, range, fit);
  const messages = summaryMessages(chat, sources, fitted, fit.request);
  const llm = { model: to.target.model, params: useSettingsStore.getState().llmParams };
  return answerOf(await requestSummary(to, buildSummaryRequest(messages, llm), signal), fitted);
}

async function askInChat(
  chatId: string,
  { chat, sources, range, fit }: SummaryJob,
  to: SummaryTarget,
  signal: AbortSignal,
): Promise<SummaryReply | null> {
  const materials = sendMaterials(chatId, chat, to.profile.baseUrl);
  const request = summaryInChatRequest(
    { chat, to: range.to, request: fit.request },
    { model: to.target.model, params: useSettingsStore.getState().llmParams },
    { ...sources, profileId: to.target.profileId },
    { tools: materials.definitions, web: materials.web },
  );
  if (request === null || !fitsSummaryLimit(request, fit)) return null;
  const reply = await requestSummary(to, request, signal);
  const { result, text } = reply;
  if (result.ok) return summaryContentOf(text).length > 0 ? reply : null;
  const isTooLong = result.failure.overflow !== undefined || result.failure.kind === 'too-large';
  return isTooLong ? null : reply;
}

function answerOf({ result, text, response }: SummaryReply, fitted: SummaryRange): SummaryAnswer {
  return result.ok ? { fitted, text, response } : { failure: result.failure };
}

async function requestSummary(
  { target, profile }: SummaryTarget,
  request: ChatCompletionRequest,
  signal: AbortSignal,
): Promise<SummaryReply> {
  let text = '';
  const recorder = startResponseRecord(target);
  const result = await llmPort().streamChat(endpointOf(profile), request, {
    onEvent: (event) => {
      recorder.observe(event);
      if (event.kind === 'delta') text = textWithDelta(text, event);
    },
    signal,
  });
  if (!result.ok) learnOverflow(target, result.failure);
  return { result, text, response: recorder.finish() };
}

function profileOf(target: LlmTarget): ConnectionProfile | undefined {
  return useLlmProfilesStore.getState().profiles.find((item) => item.id === target.profileId);
}

interface SummaryJob {
  readonly chat: Chat;
  readonly sources: PromptSources;
  readonly range: SummaryRange;
  readonly fit: SummaryFit;
}

function longDocumentOf({ chat, sources, range, fit }: SummaryJob): Attachment | null {
  return oversizedDocument(chat, sources, fitSummaryRange(chat, sources, range, fit), fit);
}

async function withShortDocuments(
  chatId: string,
  job: SummaryJob,
  first: Attachment,
  signal: AbortSignal,
): Promise<SummaryJob | LlmFailure> {
  const isWanted = (): boolean => useChatStore.getState().chats[chatId] !== undefined;
  let current = job;
  for (let file: Attachment | null = first; file !== null; file = longDocumentOf(current)) {
    const result = await summarizeDocument(chatId, file, { signal, isWanted });
    if (!result.ok) return result.failure;
    const summary = { ...file, data: result.text, summarized: true } as const;
    const messages = withAttachmentReplaced(current.chat.messages, file, summary);
    current = { ...current, chat: { ...current.chat, messages } };
  }
  return current;
}
