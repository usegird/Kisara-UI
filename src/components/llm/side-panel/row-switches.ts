import {
  isRowOn,
  isRowSent,
  isWorkflowOn,
  toggleRow,
  toggleWorkflow,
  type PromptRow,
} from '@/chat/prompt-rows';
import type { PromptComposition } from '@/chat/types';
import type { WebTools } from '@/chat/web-tools';
import type { RowSwitch } from '@/components/llm/prompt/row-switch';
import { t } from '@/i18n';
import type { ToolDefinition } from '@/port/llm-port';
import { useChatStore } from '@/store/use-chat-store';

type ToolRow = Extract<PromptRow, 'workflows' | 'expression' | 'choice' | 'dice' | 'edit' | 'web'>;

export interface ToolRowsOf<W> {
  readonly workflows: readonly W[];
  readonly expression: ToolDefinition | null;
  readonly choice: readonly ToolDefinition[];
  readonly dice: readonly ToolDefinition[];
  readonly edit: readonly ToolDefinition[];
  readonly web: WebTools | null;
}

export function rowSwitchesOf(
  chatId: string,
  composition: PromptComposition,
  comfyConnected: boolean,
): (row: PromptRow) => RowSwitch {
  return (row) => ({
    on: isRowSent(composition, row, comfyConnected),
    ...(isRowOn(composition, row) && !isRowSent(composition, row, comfyConnected)
      ? { blocked: t('llm.extension.problem.noDefinitions') }
      : {}),
    onToggle: () =>
      useChatStore.getState().updatePrompt(chatId, (prompt) => toggleRow(prompt, row)),
  });
}

export function sentToolsOf<W extends { readonly tool: { readonly name: string } }>(
  composition: PromptComposition,
  all: ToolRowsOf<W>,
  comfyConnected: boolean,
): ToolRowsOf<W> {
  const on = (row: ToolRow): boolean => isRowSent(composition, row, comfyConnected);
  const workflows = all.workflows.filter((item) => isWorkflowOn(composition, item.tool.name));
  return {
    workflows: on('workflows') ? workflows : [],
    expression: on('expression') ? all.expression : null,
    choice: on('choice') ? all.choice : [],
    dice: on('dice') ? all.dice : [],
    edit: on('edit') ? all.edit : [],
    web: on('web') ? all.web : null,
  };
}

export function workflowSwitchesOf(
  chatId: string,
  composition: PromptComposition,
): (toolName: string) => RowSwitch {
  return (toolName) => ({
    on: isWorkflowOn(composition, toolName),
    onToggle: () =>
      useChatStore.getState().updatePrompt(chatId, (prompt) => toggleWorkflow(prompt, toolName)),
  });
}
