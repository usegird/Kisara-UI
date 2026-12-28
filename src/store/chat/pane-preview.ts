import { NO_SEMANTIC_HITS } from '@/chat/semantic';
import { estimateChat } from '@/chat/tokens';
import type { NodeDefinitionMap } from '@/graph/types';
import { fileKindOf, isModelValue, isUploadInput } from '@/graph/workflow-edit/edit-value';
import { wholeWorkflow } from '@/graph/workflow-edit/lookup-workflow';
import type { ChatCompletionRequest } from '@/port/llm-port';
import { currentDraft, otherTabsOf, shownNumbersOf } from '@/store/chat/pane-lookup';
import { currentLoreLibrary, paneBudget, sourcesOf } from '@/store/slices/chat-kit';
import { scopesOfTab, useChatPaneStore } from '@/store/use-chat-pane-store';
import { previewSendRequest, useChatStore } from '@/store/use-chat-store';
import { useDefinitionsStore } from '@/store/use-definitions-store';
import { comfyUrlOfTabId } from '@/store/use-tabs-store';

export interface PaneContent {
  readonly request: ChatCompletionRequest | null;
  readonly flow?: unknown;
  readonly otherTabs?: unknown;
  readonly definitions?: unknown;
  readonly models?: unknown;
}

export function paneContentOf(tabId: string, chatId: string): PaneContent {
  const scopes = scopesOfTab(useChatPaneStore.getState(), tabId);
  const { definitions } = useDefinitionsStore.of(comfyUrlOfTabId(tabId)).getState();
  const draft = scopes.flow ? currentDraft(tabId, shownNumbersOf(tabId)) : null;
  return {
    request: previewSendRequest(chatId, currentLoreLibrary(), NO_SEMANTIC_HITS),
    ...(draft === null
      ? {}
      : {
          flow: wholeWorkflow({
            draft,
            definitions,
            showsText: scopes.values,
          }),
        }),
    ...(scopes.otherTabs
      ? {
          otherTabs: otherTabsOf(tabId).map(({ id, name, ...tab }) => ({
            tab: id,
            name,
            ...wholeWorkflow({ ...tab, showsText: false }),
          })),
        }
      : {}),
    ...(scopes.definitions
      ? { definitions: { count: definitions.size, classes: [...definitions.keys()] } }
      : {}),
    ...(scopes.models && scopes.definitions ? { models: modelNamesOf(definitions) } : {}),
  };
}

export function paneTokensOf(chatId: string): number {
  const chat = useChatStore.getState().chats[chatId];
  if (chat === undefined) return 0;
  const budget = paneBudget(chat);
  const { total, ratio } = estimateChat(chat, chat.prompt, sourcesOf(chat), budget);
  return total + Math.round(budget.tools * ratio);
}

function modelNamesOf(definitions: NodeDefinitionMap): string[] {
  const names = [...definitions.values()].flatMap((definition) =>
    definition.inputs.flatMap((input) =>
      fileKindOf(input.options, isUploadInput(input)) === 'model'
        ? (input.options ?? []).filter(isModelValue)
        : [],
    ),
  );
  return [...new Set(names)].sort();
}
