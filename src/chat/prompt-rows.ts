import type { PromptComposition } from '@/chat/types';

export const SUMMARY_ID = ':summary';

export const SYSTEM_PROMPT_ID = ':system';

const ROW_PARTS: Readonly<Partial<Record<PromptRow, string>>> = {
  systemPrompt: SYSTEM_PROMPT_ID,
  summary: SUMMARY_ID,
};

export const PROMPT_ROWS = [
  'systemPrompt',
  'summary',
  'workflows',
  'expression',
  'choice',
  'dice',
  'edit',
  'web',
] as const;

export type PromptRow = (typeof PROMPT_ROWS)[number];

export function isRowOn(composition: Pick<PromptComposition, 'off'>, row: PromptRow): boolean {
  return composition.off?.includes(row) !== true;
}

export function isRowSent(
  composition: Pick<PromptComposition, 'off'>,
  row: PromptRow,
  comfyConnected: boolean,
): boolean {
  return isRowOn(composition, row) && (row !== 'workflows' || comfyConnected);
}

export function isWorkflowOn(
  composition: Pick<PromptComposition, 'onWorkflows'>,
  toolName: string,
): boolean {
  return composition.onWorkflows?.includes(toolName) === true;
}

export function toggleWorkflow(
  composition: PromptComposition,
  toolName: string,
): PromptComposition {
  const on = isWorkflowOn(composition, toolName)
    ? (composition.onWorkflows ?? []).filter((item) => item !== toolName)
    : [...(composition.onWorkflows ?? []), toolName];
  return { ...composition, onWorkflows: on.length > 0 ? on : undefined };
}

export function parseOnWorkflows(raw: unknown): readonly string[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const on = [...new Set(raw.filter((item): item is string => typeof item === 'string'))];
  return on.length > 0 ? on : undefined;
}

export function toggleRow(composition: PromptComposition, row: PromptRow): PromptComposition {
  const off = isRowOn(composition, row)
    ? [...(composition.off ?? []), row]
    : (composition.off ?? []).filter((item) => item !== row);
  return { ...composition, off: off.length > 0 ? off : undefined };
}

export function parseOffRows(raw: unknown): readonly PromptRow[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const off = PROMPT_ROWS.filter((row) => raw.includes(row));
  return off.length > 0 ? off : undefined;
}

export function withoutOffRows<P extends { readonly itemId: string | null }>(
  composition: Pick<PromptComposition, 'off'>,
  parts: P[],
): P[] {
  const off = new Set(
    (composition.off ?? []).flatMap((row) => {
      const id = ROW_PARTS[row];
      return id === undefined ? [] : [id];
    }),
  );
  return off.size === 0
    ? parts
    : parts.filter((part) => part.itemId === null || !off.has(part.itemId));
}
