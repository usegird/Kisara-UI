import { dropCalls } from '@/chat/call-signature';
import { replaceLast, selectedCandidate, withCandidate } from '@/chat/edit';
import type { Chat, OfferedChoices } from '@/chat/types';
import { isRecord, isUnknownArray } from '@/lib/guards';
import type { ToolDefinition } from '@/port/llm-port';

export const CHOICE_TOOL_NAME = 'offer_choices';

const MIN_OPTIONS = 2;
const MAX_OPTIONS = 6;

const CHOICE_TOOL_DESCRIPTION =
  'Offer the user numbered choices. Use it whenever you ask the user to choose among options ' +
  '(what to do next in a game, which way a story goes, which plan to take), instead of ' +
  'writing the options as a list. They are shown as buttons; the user answers with a number ' +
  'or in their own words. It returns nothing to you: write your reply as text in the same ' +
  'response, and do not repeat the list in the text.';

export function choiceToolOf(): ToolDefinition {
  return {
    type: 'function',
    function: {
      name: CHOICE_TOOL_NAME,
      description: CHOICE_TOOL_DESCRIPTION,
      parameters: {
        type: 'object',
        properties: {
          question: { type: 'string', description: 'A short question, if any.' },
          options: {
            type: 'array',
            items: { type: 'string' },
            minItems: MIN_OPTIONS,
            maxItems: MAX_OPTIONS,
            description: 'Each choice as one short line, in the order to number them.',
          },
        },
        required: ['options'],
        additionalProperties: false,
      },
    },
  };
}

export function takeChoiceCalls(chat: Chat): Chat {
  const last = chat.messages.at(-1);
  const candidate = last === undefined ? undefined : selectedCandidate(last);
  const calls = candidate?.toolCalls ?? [];
  if (last?.role !== 'assistant' || candidate === undefined) return chat;
  if (!calls.some((call) => call.name === CHOICE_TOOL_NAME)) return chat;
  const offered = calls
    .filter((call) => call.name === CHOICE_TOOL_NAME)
    .map((call) => parseOfferedText(call.arguments))
    .filter((found) => found !== null)
    .at(-1);
  const rest = dropCalls(calls, (call) => call.name === CHOICE_TOOL_NAME);
  return replaceLast(chat, (message) =>
    withCandidate(message, {
      ...candidate,
      toolCalls: rest.length > 0 ? rest : undefined,
      ...(offered === undefined ? {} : { offered }),
    }),
  );
}

export function parseOffered(raw: unknown): OfferedChoices | null {
  if (!isRecord(raw) || !isUnknownArray(raw.options)) return null;
  const options = raw.options
    .flatMap((item) => (typeof item === 'string' && item.trim().length > 0 ? [item.trim()] : []))
    .slice(0, MAX_OPTIONS);
  if (options.length < MIN_OPTIONS) return null;
  const question = typeof raw.question === 'string' ? raw.question.trim() : '';
  return { ...(question.length > 0 ? { question } : {}), options };
}

export function offeredText(offered: OfferedChoices): string {
  const lines = offered.options.map((option, index) => `${String(index + 1)}. ${option}`);
  return [...(offered.question === undefined ? [] : [offered.question]), ...lines].join('\n');
}

function parseOfferedText(text: string): OfferedChoices | null {
  try {
    return parseOffered(JSON.parse(text));
  } catch {
    return null;
  }
}

export function withOffered(content: string, offered: OfferedChoices | undefined): string {
  if (offered === undefined) return content;
  const list = offeredText(offered);
  return content.trim().length === 0 ? list : `${content}\n\n${list}`;
}
