import {
  callParts,
  historyCallsOf,
  receivingRoundParts,
  roundParts,
  type PromptPart,
} from '@/chat/assemble-rounds';
import { attachedImageUrls, withDocuments, withRemovedMarks } from '@/chat/attachments';
import { withSignatures } from '@/chat/call-signature';
import { withOffered } from '@/chat/choice-tool';
import { selectedCandidate } from '@/chat/edit';
import { droppableCount, historyStartOf, purgedCount, summarizedCount } from '@/chat/history-start';
import { withLeadContext } from '@/chat/lead-context';
import { applyMacros, NO_SOURCES, sentText, type PromptSources } from '@/chat/macros';
import { inInsertOrder, roleOf } from '@/chat/prompt';
import { SUMMARY_ID, SYSTEM_PROMPT_ID, withoutOffRows } from '@/chat/prompt-rows';
import { readsDictionary, writesReply } from '@/chat/tool-calls';
import { runNotesText } from '@/chat/tool-results';
import type { Chat, ChatMessage, PromptComposition, PromptItem, SentItem } from '@/chat/types';
import { clamp } from '@/lib/clamp';
import type { ChatRequestMessage } from '@/port/llm-port';

export { SUMMARY_ID, SYSTEM_PROMPT_ID } from '@/chat/prompt-rows';

const FLOW_HEADING = '[Current workflow of this tab, added by KisaraUI]';
const MESSAGE_HEADING = '[Message from the user]';

export function summaryText(content: string): string {
  return `[Summary: ${content.trim()}]`;
}

function summaryParts(chat: Chat, sources: PromptSources): PromptPart[] {
  if (summarizedCount(chat) <= purgedCount(chat)) return [];
  const content = summaryText(applyMacros(chat.summary?.content ?? '', sources));
  return [{ itemId: SUMMARY_ID, role: 'system', content }];
}

function historyParts(chat: Chat, sources: PromptSources, drop: number): PromptPart[] {
  const skip = historyStartOf(chat) + clamp(drop, 0, droppableCount(chat));
  const parts = notedHistoryParts(chat.messages.slice(skip, -1), sources);
  parts.push(...revisionParts(chat, sources), ...replyParts(chat, sources));
  return withSignatures([
    ...withFlow(parts, sources.flowText),
    ...receivingRoundParts(chat, sources),
  ]);
}

function notedHistoryParts(messages: readonly ChatMessage[], sources: PromptSources): PromptPart[] {
  const read = messageParts(sources);
  let notes: string[] = [];
  return messages.flatMap((message) => {
    const parts = read(message);
    if (message.role === 'assistant') {
      const note = hasText(parts) ? '' : runNotesText(selectedCandidate(message)?.toolCalls ?? []);
      if (note.length > 0 && sources.toolHistory !== true) notes.push(note);
      return parts;
    }
    const [first, ...rest] = parts;
    if (message.role !== 'user' || first === undefined || notes.length === 0) return parts;
    const content = withNotes(notes, first.content);
    notes = [];
    return [{ ...first, content }, ...rest];
  });
}

function hasText(parts: readonly PromptPart[]): boolean {
  return parts.some((part) => part.role === 'assistant' && part.content.trim().length > 0);
}

function withNotes(notes: readonly string[], content: string): string {
  return [notes.join('\n'), content].filter((text) => text.length > 0).join('\n\n');
}

function withFlow(parts: readonly PromptPart[], flowText: string | undefined): PromptPart[] {
  if (flowText === undefined) return [...parts];
  const flow = `${FLOW_HEADING}\n${flowText}`;
  const last = parts.at(-1);
  if (last?.role !== 'user') return [...parts, { itemId: null, role: 'user', content: flow }];
  return [
    ...parts.slice(0, -1),
    { ...last, content: `${flow}\n\n${MESSAGE_HEADING}\n${last.content}` },
  ];
}

function replyParts(chat: Chat, sources: PromptSources): PromptPart[] {
  const last = chat.messages.at(-1);
  const receiving = last === undefined ? undefined : selectedCandidate(last);
  if (last?.role !== 'assistant' || receiving === undefined) return [];
  const reading = readsDictionary(receiving);
  if (!reading && !writesReply(receiving)) return [];
  const from = receiving.editCalls?.find((call) => call.state === 'reading')?.contentFrom ?? 0;
  const content = reading ? receiving.content.slice(0, from) : '';
  const calls: ChatMessage = { ...last, candidates: [{ ...receiving, content }], selected: 0 };
  return messageParts({ ...sources, toolHistory: true })(calls);
}

function revisionParts(chat: Chat, sources: PromptSources): PromptPart[] {
  const last = chat.messages.at(-1);
  const receiving = last === undefined ? undefined : selectedCandidate(last);
  const revision = receiving?.end.kind === 'streaming' ? receiving.revision : undefined;
  if (last?.role !== 'assistant' || revision === undefined) return [];
  const source = last.candidates[revision.base];
  const base = sentText('assistant', source?.content ?? '', sources);
  const note = base.trim().length === 0 ? runNotesText(source?.toolCalls ?? []) : '';
  const instruction = applyMacros(revision.instruction, sources);
  return [
    ...(base.length === 0 ? [] : [{ itemId: null, role: 'assistant' as const, content: base }]),
    { itemId: null, role: 'user', content: withNotes([note], instruction) },
  ];
}

function messageParts(sources: PromptSources): (message: ChatMessage) => PromptPart[] {
  const read = plainMessageParts(sources);
  const plain = (message: ChatMessage): PromptPart[] =>
    sources.contextAsSystem === true ? read(message).flatMap(withLeadContext) : read(message);
  return (message): PromptPart[] => {
    const candidate = selectedCandidate(message);
    const last = candidate?.rounds?.at(-1);
    if (candidate === undefined || last === undefined) return plain(message);
    const content = candidate.content.slice(last.contentTo).trim();
    const rest = { ...message, candidates: [{ ...candidate, content }], selected: 0 };
    return [...roundParts(candidate, sources, true), ...plain(rest)];
  };
}

function plainMessageParts(sources: PromptSources): (message: ChatMessage) => PromptPart[] {
  return (message): PromptPart[] => {
    const candidate = selectedCandidate(message);
    const written = withOffered(candidate?.content ?? '', candidate?.offered);
    const attachments = message.role === 'user' ? candidate?.attachments : undefined;
    const content = withRemovedMarks(written, attachments);
    const calls = message.role === 'assistant' ? historyCallsOf(candidate, sources) : [];
    const spoken = content.length === 0 ? '' : sentText(message.role, content, sources);
    const text = withDocuments(spoken, attachments);
    const images = attachedImageUrls(attachments);
    if (calls.length === 0) {
      if (text.length === 0 && images.length === 0) return [];
      return [
        {
          itemId: null,
          role: message.role,
          content: text,
          ...(images.length > 0 ? { images } : {}),
        },
      ];
    }
    return callParts(text, calls);
  };
}

export function sentItemsOf(chat: Chat, sources: PromptSources, drop: number): SentItem[] {
  if (sources.squashSystem === true) return [];
  const ids = new Set(chat.prompt.items.map((item) => item.id));
  return assembleParts(chat, chat.prompt, sources, drop).flatMap((part, at) =>
    part.itemId !== null && ids.has(part.itemId) ? [{ index: at + 1, itemId: part.itemId }] : [],
  );
}

function outsideToolGroup(history: readonly PromptPart[], slot: number): number {
  let index = slot;
  while (index < history.length && history[index]?.role === 'tool') index += 1;
  return index;
}

function itemText(item: PromptItem, sources: PromptSources): string {
  const raw =
    item.marker === null
      ? (sources.overrideText?.(item.id, item.content) ?? item.content)
      : sources.markerText(item.marker);
  return raw.trim().length === 0 ? '' : applyMacros(raw, sources);
}

function depthOf(item: PromptItem): number {
  return item.position.kind === 'depth' ? item.position.depth : -1;
}

function insertDepthItems(
  history: readonly PromptPart[],
  items: readonly PromptItem[],
  sources: PromptSources,
): PromptPart[][] {
  const n = history.length;
  const slots: PromptPart[][] = Array.from({ length: n + 1 }, () => []);
  const depthItems = inInsertOrder(
    items.filter((item) => item.enabled && item.position.kind === 'depth'),
  );
  for (const item of depthItems) {
    const content = itemText(item, sources);
    if (content.length === 0) continue;
    const slot = outsideToolGroup(history, Math.max(0, n - depthOf(item)));
    slots[slot]?.push({ itemId: item.id, role: item.role, content });
  }
  return slots;
}

export function assembleParts(
  chat: Chat,
  composition: PromptComposition,
  sources: PromptSources = NO_SOURCES,
  drop = 0,
): PromptPart[] {
  const history = historyParts(chat, sources, drop);
  const slots = insertDepthItems(
    history,
    [...composition.items, ...(sources.extraItems ?? [])],
    sources,
  );
  const flat = (from: number, to: number): PromptPart[] =>
    history.slice(from, to).flatMap((part, index) => [part, ...(slots[from + index + 1] ?? [])]);

  const relative = composition.items.filter(
    (item) => item.enabled && item.position.kind === 'relative',
  );
  const inputMarker = relative.find((item) => item.marker === 'currentInput');
  const last = history.at(-1);
  const moveInput = inputMarker !== undefined && last?.role === 'user';
  const historyBlock = [
    ...summaryParts(chat, sources),
    ...(slots[0] ?? []),
    ...flat(0, moveInput ? history.length - 1 : history.length),
  ];
  const inputBlock =
    moveInput && last !== undefined ? [last, ...(slots[history.length] ?? [])] : [];

  const parts = itemParts(relative, composition, sources, { historyBlock, inputBlock });
  const prefill = prefillText(composition, sources);
  if (prefill.length > 0) parts.push({ itemId: PREFILL_ID, role: 'assistant', content: prefill });
  return withoutOffRows(composition, withSystemPrompt(parts, sources));
}

function itemParts(
  relative: readonly PromptItem[],
  composition: PromptComposition,
  sources: PromptSources,
  blocks: { readonly historyBlock: PromptPart[]; readonly inputBlock: PromptPart[] },
): PromptPart[] {
  const parts: PromptPart[] = [];
  let inputPlaced = false;
  for (const item of relative) {
    if (item.marker === 'chatHistory') parts.push(...blocks.historyBlock);
    else if (item.marker === 'currentInput') {
      if (!inputPlaced) parts.push(...blocks.inputBlock);
      inputPlaced = true;
    } else {
      const content = itemText(item, sources);
      const role = roleOf(composition.items, item);
      if (content.length > 0) parts.push({ itemId: item.id, role, content });
    }
  }
  return parts;
}

function withSystemPrompt(parts: PromptPart[], sources: PromptSources): PromptPart[] {
  const systemPrompt = sources.systemPrompt ?? '';
  const system = systemPrompt.trim().length > 0 ? applyMacros(systemPrompt, sources) : '';
  return system.length > 0
    ? [{ itemId: SYSTEM_PROMPT_ID, role: 'system', content: system }, ...parts]
    : parts;
}

export const PREFILL_ID = ':prefill';

export function prefillText(composition: PromptComposition, sources: PromptSources): string {
  const { content, enabled } = composition.prefill;
  return enabled && content.length > 0 ? applyMacros(content, sources) : '';
}

function isToolPart(part: PromptPart): boolean {
  return part.role === 'tool' || part.toolCalls !== undefined;
}

function toMessage(
  part: PromptPart,
  content: string,
  images: readonly string[],
): ChatRequestMessage {
  if (part.role === 'tool') {
    return { role: 'tool', tool_call_id: part.toolCallId ?? '', content };
  }
  if (part.toolCalls !== undefined) {
    return {
      role: 'assistant',
      content: content.length > 0 ? content : null,
      tool_calls: part.toolCalls,
    };
  }
  if (images.length === 0) return { role: part.role, content };
  return {
    role: part.role,
    content: [
      ...(content.length > 0 ? [{ type: 'text', text: content } as const] : []),
      ...images.map((url) => ({ type: 'image_url', image_url: { url } }) as const),
    ],
  };
}

export function mergeParts(parts: readonly PromptPart[], squash = false): ChatRequestMessage[] {
  const merged: { part: PromptPart; content: string }[] = [];
  for (const part of parts) {
    const previous = merged.at(-1);
    const joinable =
      squash &&
      previous !== undefined &&
      previous.part.role === 'system' &&
      part.role === 'system' &&
      !isToolPart(previous.part) &&
      !isToolPart(part);
    if (joinable) previous.content = `${previous.content}\n${part.content}`;
    else merged.push({ part, content: part.content });
  }
  return merged.map(({ part, content }) => toMessage(part, content, part.images ?? []));
}
