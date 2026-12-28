import { choiceToolOf } from '@/chat/choice-tool';
import { diceToolOf } from '@/chat/dice-tool';
import type { ToolDefinition } from '@/port/llm-port';
import { useSettingsStore } from '@/store/use-settings-store';

export function useChoiceTools(): readonly ToolDefinition[] {
  const on = useSettingsStore((state) => state.chatChoiceTool);
  return on ? [choiceToolOf()] : [];
}

export function useDiceTools(): readonly ToolDefinition[] {
  const on = useSettingsStore((state) => state.chatDiceTool);
  return on ? [diceToolOf()] : [];
}
