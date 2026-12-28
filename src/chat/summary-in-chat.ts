import type { PromptSources } from '@/chat/macros';
import { isRowOn } from '@/chat/prompt-rows';
import { buildChatRequest, SUMMARY_MAX_TOKENS, type RequestPlan } from '@/chat/request';
import { keptSummary, summaryInstruction, type SummaryFit } from '@/chat/summary';
import { estimateMessages, estimateTools } from '@/chat/tokens';
import type { Chat, ChatMessage, PromptComposition } from '@/chat/types';
import type { ChatCompletionRequest, ChatRequestMessage, GenerationParams } from '@/port/llm-port';

const TASK_LEAD = [
  'Stop the conversation here and do the following task instead. It overrides any role, tone or',
  'length rules above. The conversation is everything above this message. If a summary of earlier',
  'messages is included there, treat it as the previous summary. Attached images will not be',
  'available later either, so note what they show where it matters. Do not call any tools.',
].join('\n');

const RECEIVING: ChatMessage = {
  id: ':summary-receiving',
  role: 'assistant',
  candidates: [{ content: '', reasoning: '', end: { kind: 'streaming' } }],
  selected: 0,
};

interface SummaryInChat {
  readonly chat: Chat;
  readonly to: number;
  readonly request?: string | undefined;
}

export function summaryInChatRequest(
  { chat, to, request }: SummaryInChat,
  llm: { readonly model: string; readonly params: GenerationParams },
  sources: PromptSources,
  plan: RequestPlan,
): ChatCompletionRequest | null {
  const prompt = upToHistory(chat.prompt);
  if (prompt === null) return null;
  if (keptSummary(chat).length > 0 && !isRowOn(chat.prompt, 'summary')) return null;
  const upTo = { ...chat, prompt, messages: [...chat.messages.slice(0, to), RECEIVING] };
  const built = buildChatRequest(
    upTo,
    llm,
    { ...sources, flowText: undefined, extraItems: undefined },
    { tools: plan.tools, web: plan.web },
  );
  const { stop, max_tool_calls: calls, ...rest } = built;
  void stop;
  void calls;
  const instruction = `${TASK_LEAD}\n\n${summaryInstruction(request)}`;
  return {
    ...rest,
    max_tokens: SUMMARY_MAX_TOKENS,
    messages: withInstruction(built.messages, instruction),
    ...(built.tools === undefined ? {} : { tool_choice: 'none' as const }),
  };
}

export function summaryContentOf(text: string): string {
  const trimmed = text.trim();
  const wrapped = /^\[Summary:([\s\S]*)\]$/.exec(trimmed);
  return (wrapped?.[1] ?? trimmed).trim();
}

export function fitsSummaryLimit(
  request: ChatCompletionRequest,
  { limit, ratio }: SummaryFit,
): boolean {
  if (limit === null) return true;
  const estimated = estimateMessages(request.messages) + estimateTools(request.tools ?? []);
  return estimated * ratio <= limit;
}

function upToHistory(prompt: PromptComposition): PromptComposition | null {
  const items = prompt.items.filter(
    (item) => item.enabled && item.position.kind === 'relative' && item.marker !== 'currentInput',
  );
  const at = items.findIndex((item) => item.marker === 'chatHistory');
  if (at < 0) return null;
  return {
    ...prompt,
    items: items.slice(0, at + 1),
    prefill: { ...prompt.prefill, enabled: false },
  };
}

function withInstruction(
  messages: readonly ChatRequestMessage[],
  instruction: string,
): ChatRequestMessage[] {
  const last = messages.at(-1);
  if (last?.role !== 'user') return [...messages, { role: 'user', content: instruction }];
  const content =
    typeof last.content === 'string'
      ? `${last.content}\n\n${instruction}`
      : [...(last.content ?? []), { type: 'text' as const, text: instruction }];
  return [...messages.slice(0, -1), { ...last, content }];
}
