import { EnabledToggle } from '@/components/llm/prompt/PromptItemCard';

export interface RowSwitch {
  readonly on: boolean;
  readonly blocked?: string | undefined;
  readonly onToggle: () => void;
}

export function switchHeaderOf(
  label: string,
  rowSwitch: RowSwitch | undefined,
): {
  readonly struck: boolean;
  readonly actions: React.ReactNode;
  readonly hint?: string | undefined;
} {
  if (rowSwitch === undefined) return { struck: false, actions: null };
  return {
    struck: !rowSwitch.on,
    hint: rowSwitch.blocked,
    actions: <EnabledToggle label={label} enabled={rowSwitch.on} onToggle={rowSwitch.onToggle} />,
  };
}
