import { estimateMessage } from '@/chat/tokens';
import type { WebTools } from '@/chat/web-tools';
import { t } from '@/i18n';
import type { ServerTool, ToolDefinition } from '@/port/llm-port';

export const AUX_TOOLS_ID = ':aux-tools';

export type AuxRow = 'expression' | 'choice' | 'dice' | 'edit' | 'web';

export interface AuxFeature {
  readonly row: AuxRow;
  readonly label: string;
  readonly tokens: number;
  readonly parts?: readonly { readonly name: string; readonly tokens: number }[] | undefined;
}

export interface AuxToolsInput {
  readonly expression: ToolDefinition | null;
  readonly choice: readonly ToolDefinition[];
  readonly dice: readonly ToolDefinition[];
  readonly edit: readonly ToolDefinition[];
  readonly web: WebTools | null;
}

export function auxFeaturesOf(input: AuxToolsInput, ratio: number): AuxFeature[] {
  const features: (AuxFeature | null)[] = [
    featureOf(
      'expression',
      t('llm.expression.card.title'),
      input.expression === null ? [] : [input.expression],
      ratio,
    ),
    featureOf('choice', t('llm.extension.choiceTool.title'), input.choice, ratio),
    featureOf('dice', t('llm.extension.diceTool.title'), input.dice, ratio),
    featureOf('edit', t('llm.extension.edit.title'), input.edit, ratio),
    featureOf('web', t('llm.settings.webSearch'), input.web?.tools ?? [], ratio),
  ];
  return features.filter((feature): feature is AuxFeature => feature !== null);
}

function featureOf(
  row: AuxRow,
  label: string,
  definitions: readonly (ToolDefinition | ServerTool)[],
  ratio: number,
): AuxFeature | null {
  if (definitions.length === 0) return null;
  const each = definitions.map((item) => ({
    name: 'function' in item ? item.function.name : item.type,
    tokens: estimateMessage(JSON.stringify(item), ratio),
  }));
  const tokens = each.reduce((sum, item) => sum + item.tokens, 0);
  return row === 'edit' ? { row, label, tokens, parts: each } : { row, label, tokens };
}
