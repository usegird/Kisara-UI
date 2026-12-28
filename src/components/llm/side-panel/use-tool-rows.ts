import type { Dictionary } from '@/chat/dictionary';
import type { Chat } from '@/chat/types';
import { workflowToolsOf, type ChatTool } from '@/components/llm/side-panel/prompt-summary';
import type { ToolRowsOf } from '@/components/llm/side-panel/row-switches';
import { useChoiceTools, useDiceTools } from '@/components/llm/side-panel/use-choice-tools';
import { useEditTools } from '@/components/llm/side-panel/use-edit-tools';
import { useExpressionTool } from '@/components/llm/side-panel/use-expression-tool';
import { useWebTools } from '@/hooks/chat/use-web-tools';
import { useSettingsStore } from '@/store/use-settings-store';
import { useWorkflowToolsStore } from '@/store/use-workflow-tools-store';

export function useToolRows(
  chat: Chat | undefined,
  dictionaries: Readonly<Record<string, Dictionary>>,
): { readonly workflowsOn: boolean; readonly rows: ToolRowsOf<ChatTool> } {
  const workflowsOn = useSettingsStore((state) => state.chatComfyTools);
  const entries = useWorkflowToolsStore((state) => state.entries);
  const expression = useExpressionTool(chat);
  const choice = useChoiceTools();
  const dice = useDiceTools();
  const web = useWebTools();
  const edit = useEditTools(chat, dictionaries);
  const workflows =
    chat === undefined
      ? []
      : workflowToolsOf({ on: workflowsOn, entries }, chat, chat.prompt.workflowGuide ?? '');
  return { workflowsOn, rows: { workflows, expression, choice, dice, edit, web } };
}
