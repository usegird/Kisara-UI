import { estimateAttachment } from '@/chat/attachment-fit';
import {
  cardFieldOf,
  cardFieldValue,
  cardMarkerText,
  characterView,
  markerHasContent,
  type CardView,
} from '@/chat/card';
import { characterOf, chatLorebooks } from '@/chat/chat-sources';
import { lorebookDictionary } from '@/chat/dictionary';
import { lorebookEntries } from '@/chat/lore';
import { isAnchorItem, isFixedItem } from '@/chat/prompt';
import { estimateMessage, replyReserveOf } from '@/chat/tokens';
import type { Attachment, Chat, PromptItem } from '@/chat/types';
import type { WebTools } from '@/chat/web-tools';
import { attachmentLabel } from '@/components/llm/message/attachment-label';
import { loreRows, type AdditionalInfoInput } from '@/components/llm/prompt/additional-info-rows';
import type { ItemSummary } from '@/components/llm/prompt/PromptItemList';
import type { ToolRowsOf } from '@/components/llm/side-panel/row-switches';
import { t } from '@/i18n';
import type { ServerTool, ToolDefinition } from '@/port/llm-port';
import { activeWorkflowTools, toChatTools } from '@/store/use-workflow-tools-store';

export const NONE: Pick<ItemSummary, 'source' | 'note' | 'lore' | 'card'> = {
  source: '',
  note: '',
  lore: [],
  card: null,
};

export function currentInputSummary(
  attachments: readonly Attachment[],
  empty: boolean,
): ItemSummary {
  const attached = attachments.map((item) => ({
    key: item.data ?? item.name,
    name: attachmentLabel(item),
    tokens: estimateAttachment(item),
  }));
  return { ...NONE, text: attached.map(({ name }) => name).join(', '), empty, attached };
}

export interface HistoryInput extends AdditionalInfoInput {
  readonly counts: { readonly kept: number; readonly dropped: number };
}

export function summaryOf(
  chat: Chat,
  item: PromptItem,
  view: CardView | null,
  lore: HistoryInput,
): ItemSummary {
  const card = cardEditOf(chat, item, view);
  if (card !== null) {
    const head = headOf(card.value);
    return { ...NONE, text: head, empty: head.length === 0, card };
  }
  switch (item.marker) {
    case null: {
      const head = headOf(item.content);
      return { ...NONE, text: head, empty: head.length === 0 };
    }
    case 'chatHistory': {
      const { kept, dropped } = lore.counts;
      const text = t('llm.prompt.source.history', { kept, dropped });
      const empty = chat.messages.length === 0;
      return { ...NONE, text, empty, lore: loreRows(lore).history };
    }
    case 'currentInput':
      return { ...NONE, text: '', empty: true };
    case 'personaDescription': {
      const persona = chat.persona;
      const head = persona === null ? '' : headOf(persona.description || persona.name);
      return { ...NONE, text: head, empty: head.length === 0 };
    }
    case 'additionalInfo': {
      const rows = loreRows(lore).additional;
      const hits = rows.filter((row) => row.kind === 'entry').length;
      const text = hits === 0 ? '' : t('llm.prompt.lore.hits', { count: hits });
      return { ...NONE, text, empty: hits === 0, lore: rows };
    }
    default: {
      if (view === null) {
        const note = t('llm.prompt.notes.noPreset');
        return { ...NONE, text: t('llm.prompt.source.noPreset'), empty: true, note };
      }
      const source = cardMarkerText(view, item.marker);
      const head = headOf(source);
      return { ...NONE, text: head, empty: head.length === 0, source };
    }
  }
}

export function characterViewOf(
  fields: ReturnType<typeof characterOf>,
  books: ReturnType<typeof chatLorebooks>,
): ReturnType<typeof characterView> | null {
  return fields === null ? null : characterView(fields, lorebookEntries(books));
}

export function isFilledItem(
  item: PromptItem,
  card: ReturnType<typeof characterView> | null,
  persona: Chat['persona'],
): boolean {
  if (item.marker === null) return item.content.trim().length > 0;
  if (card === null) return isFixedItem(item) || isAnchorItem(item);
  return markerHasContent(card, item.marker, persona);
}

export function ownLoreOf(
  chat: Chat,
  books: ReturnType<typeof chatLorebooks>,
): ReturnType<typeof lorebookDictionary>[] {
  return books.flatMap((book) =>
    book.off === true || book.entries.length === 0
      ? []
      : [lorebookDictionary({ ...book, name: book.name || (chat.presetName ?? '') })],
  );
}

export type ChatTool = ReturnType<typeof toChatTools>[number];

export function toolRowsTokensOf(rows: ToolRowsOf<ChatTool>, ratio: number): number {
  return (
    toolTokensOf(rows.workflows, ratio) +
    sumOf(
      [rows.expression, ...rows.choice, ...rows.dice, ...rows.edit].map((item) =>
        definitionTokensOf(item, ratio),
      ),
    ) +
    webToolTokensOf(rows.web, ratio)
  );
}

export function toolTokensOf(tools: readonly ChatTool[], ratio: number): number {
  return sumOf(tools.map((item) => estimateMessage(JSON.stringify(item.definition), ratio)));
}

function sumOf(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0);
}

export function toolDefinitionsOf(
  tools: readonly ChatTool[],
  expression: ToolDefinition | null,
  edit: readonly ToolDefinition[],
  web: WebTools | null,
): (ToolDefinition | ServerTool)[] {
  const definitions = tools.map((item) => item.definition);
  return [
    ...definitions,
    ...(expression === null ? [] : [expression]),
    ...edit,
    ...(web?.tools ?? []),
  ];
}

export function webToolTokensOf(web: Pick<WebTools, 'tools'> | null, ratio: number): number {
  return sumOf((web?.tools ?? []).map((tool) => estimateMessage(JSON.stringify(tool), ratio)));
}

export function definitionTokensOf(definition: ToolDefinition | null, ratio: number): number {
  return definition === null ? 0 : estimateMessage(JSON.stringify(definition), ratio);
}

export function workflowToolsOf(
  chosen: {
    readonly on: boolean;
    readonly entries: Parameters<typeof activeWorkflowTools>[0];
  },
  chat: Chat,
  guide: string,
): ReturnType<typeof toChatTools> {
  const { on, entries } = chosen;
  return on ? toChatTools(activeWorkflowTools(entries), chat, guide) : [];
}

export function isOverLimit(lastActual: number | null, limit: number | null): boolean {
  return limit !== null && lastActual !== null && lastActual > limit;
}

export function totalHoverOf(context: number | null, maxTokens: number | undefined): string {
  const note = t('llm.prompt.totalNote');
  return context === null ? note : `${limitDetailOf(context, maxTokens)}\n${note}`;
}

function limitDetailOf(context: number, maxTokens: number | undefined): string {
  if (maxTokens === undefined) {
    const reserve = replyReserveOf(context, maxTokens);
    return t('llm.prompt.limitDetailNoMax', { context, reserve });
  }
  return t('llm.prompt.limitDetail', { context, maxTokens });
}

function headOf(text: string): string {
  return text.trim().split('\n')[0] ?? '';
}

function cardEditOf(chat: Chat, item: PromptItem, view: CardView | null): ItemSummary['card'] {
  const field = cardFieldOf(item);
  if (view === null || field === null) return null;
  const value = cardFieldValue(view, field);
  if (item.marker === null && (value.trim().length === 0 || !chat.prompt.usePresetOverrides)) {
    return null;
  }
  return { field, value };
}

export function eachToolTokensOf(tools: readonly ChatTool[], ratio: number): Map<string, number> {
  return new Map(
    tools.map((item) => [item.tool.name, estimateMessage(JSON.stringify(item.definition), ratio)]),
  );
}

export function hasToolRows(workflowsOn: boolean, aux: readonly unknown[]): boolean {
  return workflowsOn || aux.length > 0;
}

export function filledRowsOf(chat: Chat): string[] {
  const card = characterViewOf(characterOf(chat), chatLorebooks(chat));
  return chat.prompt.items
    .filter((item) => item.enabled && isFilledItem(item, card, chat.persona))
    .map((item) => item.id);
}
