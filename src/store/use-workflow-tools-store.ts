import { create } from 'zustand';

import { isWorkflowOn } from '@/chat/prompt-rows';
import { TOOL_REPLY_RULE, toolFunction, withArgumentGuide } from '@/chat/request';
import { parseToolArguments } from '@/chat/tool-arguments';
import type { Chat, ToolCallRecord, ToolCallState } from '@/chat/types';
import {
  isToolName,
  readWorkflowTool,
  toolArguments,
  withImageChoices,
  type ToolArgument,
  type WorkflowTool,
} from '@/graph/workflow-tool';
import type { ToolDefinition } from '@/port/llm-port';
import { imageReferences } from '@/store/run/workflow-tool-images';
import { provideChatTools } from '@/store/use-chat-store';
import { useConnectionStore } from '@/store/use-connection-store';
import { useDefinitionsStore } from '@/store/use-definitions-store';
import { useSettingsStore } from '@/store/use-settings-store';
import { useTabsStore, type TabsState } from '@/store/use-tabs-store';

export type WorkflowToolProblem = 'bad-name' | 'no-definitions';

export type LoadedWorkflowTool =
  | {
      readonly kind: 'ready';
      readonly tabId: string;
      readonly tool: WorkflowTool;
      readonly args: readonly ToolArgument[];
      readonly definition: ToolDefinition;
    }
  | { readonly kind: 'problem'; readonly tabId: string; readonly problem: WorkflowToolProblem };

interface WorkflowToolsState {
  readonly entries: readonly LoadedWorkflowTool[];
  readonly refresh: (baseUrl: string) => void;
}

type OpenTabs = Pick<TabsState, 'tabs' | 'snapshots' | 'activeId'>;

export interface ToolTab {
  readonly tabId: string;
  readonly name: string;
  readonly tool: WorkflowTool;
  readonly path: string | null;
}

export function listToolTabs(
  baseUrl: string,
  { tabs, snapshots, activeId }: OpenTabs = useTabsStore.getState(),
): ToolTab[] {
  return tabs.flatMap((tab): ToolTab[] => {
    if (tab.kind !== 'workflow' || tab.comfyUrl !== baseUrl) return [];
    const isActive = tab.id === activeId;
    const snapshot = isActive ? useTabsStore.getState().readTab(tab.id) : snapshots[tab.id];
    const tool = snapshot?.workflow ? readWorkflowTool(snapshot.workflow) : null;
    if (!snapshot || tool === null) return [];
    const path = snapshot.savedOn === baseUrl ? (snapshot.savedPath ?? null) : null;
    return [{ tabId: tab.id, name: snapshot.name, tool, path }];
  });
}

function loadEntry(baseUrl: string, { tabId, tool }: ToolTab): LoadedWorkflowTool {
  const definitions = useDefinitionsStore.of(baseUrl).getState().definitions;
  const connected = useConnectionStore.of(baseUrl).getState().status === 'connected';
  const workflow = useTabsStore.getState().readTab(tabId)?.workflow;
  if (!connected || definitions.size === 0 || !workflow) {
    return { kind: 'problem', tabId, problem: 'no-definitions' };
  }
  if (!isToolName(tool.name)) return { kind: 'problem', tabId, problem: 'bad-name' };
  const args = toolArguments(workflow, definitions, tool);
  return {
    kind: 'ready',
    tabId,
    tool,
    args,
    definition: { type: 'function', function: toolFunction(tool, args) },
  };
}

export const useWorkflowToolsStore = create<WorkflowToolsState>()((set) => ({
  entries: [],
  refresh: (baseUrl) =>
    set({ entries: listToolTabs(baseUrl).map((tab) => loadEntry(baseUrl, tab)) }),
}));

useTabsStore.subscribe((state, previous) => {
  if (state.tabs === previous.tabs) return;
  const { entries } = useWorkflowToolsStore.getState();
  const open = entries.filter((entry) => state.tabs.some((tab) => tab.id === entry.tabId));
  if (open.length < entries.length) useWorkflowToolsStore.setState({ entries: open });
});

export interface ActiveWorkflowTool {
  readonly tabId: string;
  readonly tool: WorkflowTool;
  readonly args: readonly ToolArgument[];
  readonly definition: ToolDefinition;
}

export function activeWorkflowTools(entries: readonly LoadedWorkflowTool[]): ActiveWorkflowTool[] {
  const seen = new Set<string>();
  return entries.filter((entry): entry is ActiveWorkflowTool & { readonly kind: 'ready' } => {
    if (entry.kind !== 'ready' || seen.has(entry.tool.name)) return false;
    seen.add(entry.tool.name);
    return true;
  });
}

function currentWorkflowTools(): ActiveWorkflowTool[] {
  if (!useSettingsStore.getState().chatComfyTools) return [];
  return activeWorkflowTools(useWorkflowToolsStore.getState().entries);
}

export function toChatTools(
  tools: readonly ActiveWorkflowTool[],
  chat: Chat | undefined,
  guide: string = chat?.prompt.workflowGuide ?? '',
): ActiveWorkflowTool[] {
  const references = imageReferences(chat);
  const added = [guide.trim(), TOOL_REPLY_RULE].filter((text) => text.length > 0).join('\n\n');
  return tools.map((item) => {
    const images = item.args.some((arg) => arg.image === true);
    const args = images ? withImageChoices(item.args, references) : item.args;
    const spec = withArgumentGuide(toolFunction(item.tool, args), added);
    return { ...item, args, definition: { type: 'function', function: spec } };
  });
}

export function chatWorkflowTools(chat: Chat | undefined): ActiveWorkflowTool[] {
  return toChatTools(currentWorkflowTools(), chat);
}

function checkToolCall(call: ToolCallRecord, chat: Chat | undefined): ToolCallState {
  const found = chatWorkflowTools(chat).find((item) => item.tool.name === call.name);
  if (found === undefined) return { kind: 'invalid', problem: { code: 'unknown-tool' } };
  const parsed = parseToolArguments(found.args, call.arguments);
  return parsed.ok ? { kind: 'waiting' } : { kind: 'invalid', problem: parsed.problem };
}

provideChatTools({
  definitions: (chat) =>
    chatWorkflowTools(chat)
      .filter((item) => chat !== undefined && isWorkflowOn(chat.prompt, item.tool.name))
      .map((item) => item.definition),
  check: checkToolCall,
});
