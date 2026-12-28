import {
  documentSummaryMessages,
  needsAnotherPass,
  nextPartEnd,
  type DocumentPart,
} from '@/chat/attachment-summary';
import { endpointOf } from '@/chat/connection-profile';
import { buildSummaryRequest } from '@/chat/request';
import { textWithDelta } from '@/chat/stream-receive';
import { calibration } from '@/chat/tokens';
import type { Attachment } from '@/chat/types';
import type { LlmFailure } from '@/port/llm-port';
import { currentLlmTarget, learnOverflow } from '@/store/chat/llm-target';
import { llmPort } from '@/store/ports/llm-port';
import { currentSummaryLimit, sourcesOf } from '@/store/slices/chat-kit';
import { useChatStore } from '@/store/use-chat-store';
import { useLlmProfilesStore } from '@/store/use-llm-profiles-store';
import { useSettingsStore } from '@/store/use-settings-store';

type SummaryResult =
  | { readonly ok: true; readonly text: string }
  | { readonly ok: false; readonly failure: LlmFailure };

interface SummaryRun {
  readonly signal: AbortSignal;
  readonly isWanted: () => boolean;
  readonly advance?: ((chars: number) => void) | undefined;
}

export async function summarizeDocument(
  chatId: string,
  file: Attachment,
  run: SummaryRun,
): Promise<SummaryResult> {
  let source = file.data ?? '';
  let pass = await summarizeParts(chatId, { name: file.name, text: source }, run);
  while (pass.ok && pass.count > 1 && needsAnotherPass(pass.text, source, partLimitOf(chatId))) {
    source = pass.text;
    pass = await summarizeParts(
      chatId,
      { name: file.name, text: source },
      { ...run, advance: undefined },
    );
  }
  return pass;
}

type PartsResult =
  | { readonly ok: true; readonly text: string; readonly count: number }
  | { readonly ok: false; readonly failure: LlmFailure };

async function summarizeParts(
  chatId: string,
  document: DocumentPart,
  { signal, isWanted, advance }: SummaryRun,
): Promise<PartsResult> {
  const { name, text } = document;
  const summaries: string[] = [];
  let from = 0;
  while (from < text.length) {
    if (signal.aborted || !isWanted()) return { ok: false, failure: { kind: 'stopped' } };
    const to = nextPartEnd(document, from, partLimitOf(chatId));
    const result = await requestSummary({ name, text: text.slice(from, to) }, signal);
    if (!result.ok) return result;
    summaries.push(result.text);
    advance?.(to - from);
    from = to;
  }
  return { ok: true, text: summaries.join('\n\n'), count: summaries.length };
}

function partLimitOf(chatId: string): number | null {
  const limit = currentSummaryLimit();
  const chat = useChatStore.getState().chats[chatId];
  if (limit === null || chat === undefined) return limit;
  return Math.floor(limit / calibration(chat, chat.prompt, sourcesOf(chat)).ratio);
}

async function requestSummary(part: DocumentPart, signal: AbortSignal): Promise<SummaryResult> {
  const target = currentLlmTarget();
  const profile = useLlmProfilesStore
    .getState()
    .profiles.find((item) => item.id === target.profileId);
  if (profile === undefined || target.model.trim().length === 0) {
    return { ok: false, failure: { kind: 'not-found' } };
  }
  const llm = { model: target.model, params: useSettingsStore.getState().llmParams };
  let text = '';
  const result = await llmPort().streamChat(
    endpointOf(profile),
    buildSummaryRequest(documentSummaryMessages(part), llm),
    {
      onEvent: (event) => {
        if (event.kind === 'delta') text = textWithDelta(text, event);
      },
      signal,
    },
  );
  if (!result.ok) {
    learnOverflow(target, result.failure);
    return { ok: false, failure: result.failure };
  }
  const content = text.trim();
  return content.length === 0
    ? { ok: false, failure: { kind: 'bad-response' } }
    : { ok: true, text: content };
}
