import { choiceToolOf, takeChoiceCalls } from '@/chat/choice-tool';
import { diceToolOf } from '@/chat/dice-tool';
import type { Chat } from '@/chat/types';
import type { ToolDefinition } from '@/port/llm-port';
import { useSettingsStore } from '@/store/use-settings-store';

export function choiceToolsFor(): ToolDefinition[] {
  return useSettingsStore.getState().chatChoiceTool ? [choiceToolOf()] : [];
}

export function diceToolsFor(): ToolDefinition[] {
  return useSettingsStore.getState().chatDiceTool ? [diceToolOf()] : [];
}

export function settleChoiceCalls(received: Chat, completed: boolean): Chat {
  return completed ? takeChoiceCalls(received) : received;
}
