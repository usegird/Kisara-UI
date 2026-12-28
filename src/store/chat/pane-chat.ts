import { NO_SOURCES, type PromptSources } from '@/chat/macros';
import { EMPTY_CHAT, type Chat } from '@/chat/types';
import { LOOK_UP_TOOL, WORKFLOW_CHAT_TOOLS } from '@/chat/workflow-chat-tools';
import { LOOKUP_SCOPES } from '@/graph/workflow-edit/scopes';
import { newShortId } from '@/lib/id';
import type { ToolDefinition } from '@/port/llm-port';
import { editsTab, scopesOfTab, useChatPaneStore } from '@/store/use-chat-pane-store';
import { useChatStore, type ChatState } from '@/store/use-chat-store';
import { useSystemPromptsStore } from '@/store/use-system-prompts-store';
import { useTabsStore } from '@/store/use-tabs-store';
import { useWorkflowProposalStore } from '@/store/use-workflow-proposal-store';

const READING_TOOLS = WORKFLOW_CHAT_TOOLS.filter((tool) => tool.function.name === LOOK_UP_TOOL);

export function paneChatIdOf(chats: ChatState['chats'], tabId: string): string | undefined {
  return Object.keys(chats).find((id) => chats[id]?.workflowTabId === tabId);
}

export function ensurePaneChat(tabId: string): string {
  const { chats, put } = useChatStore.getState();
  const known = paneChatIdOf(chats, tabId);
  if (known !== undefined) return known;
  const chatId = newShortId();
  const now = Date.now();
  put(chatId, { ...EMPTY_CHAT, workflowTabId: tabId, createdAt: now, updatedAt: now });
  return chatId;
}

export function renewPaneChat(tabId: string): string {
  const { chats, unload } = useChatStore.getState();
  const known = paneChatIdOf(chats, tabId);
  if (known !== undefined) unload(known);
  return ensurePaneChat(tabId);
}

export function movePaneChat(from: string, to: string): void {
  const { chats, unload, update } = useChatStore.getState();
  const moving = paneChatIdOf(chats, from);
  if (moving === undefined || from === to) return;
  const taken = paneChatIdOf(chats, to);
  if (taken !== undefined) unload(taken);
  update(moving, { workflowTabId: to });
  useChatPaneStore.getState().move(from, to);
}

export function paneToolsOf(chat: Chat): readonly ToolDefinition[] {
  const tabId = chat.workflowTabId ?? '';
  const pane = useChatPaneStore.getState();
  if (editsTab(pane, tabId)) return WORKFLOW_CHAT_TOOLS;
  const scopes = scopesOfTab(pane, tabId);
  const called = chat.messages.some(({ candidates }) =>
    candidates.some(({ rounds }) => (rounds?.length ?? 0) > 0),
  );
  return called || LOOKUP_SCOPES.some((scope) => scopes[scope]) ? READING_TOOLS : [];
}

export function paneSourcesOf(tabId: string): PromptSources {
  const pane = useChatPaneStore.getState();
  const scopes = scopesOfTab(pane, tabId);
  const templateId = pane.systemTemplates[tabId] ?? '';
  return {
    ...NO_SOURCES,
    systemPrompt: useSystemPromptsStore.getState().templates[templateId]?.content,
    squashSystem: true,
    allowedScopes: LOOKUP_SCOPES.filter((scope) => scopes[scope]),
    contextAsSystem: true,
  };
}

export function startPaneCleanup(): () => void {
  return useTabsStore.subscribe((state, previous) => {
    if (state.tabs === previous.tabs) return;
    const open = new Set(state.tabs.map((tab) => tab.id));
    for (const { id } of previous.tabs) {
      if (open.has(id)) continue;
      const { chats, unload } = useChatStore.getState();
      const chatId = paneChatIdOf(chats, id);
      if (chatId !== undefined) unload(chatId);
      useWorkflowProposalStore.getState().forget(id);
      useChatPaneStore.getState().forget(id);
    }
  });
}
