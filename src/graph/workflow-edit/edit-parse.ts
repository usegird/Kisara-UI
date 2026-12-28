import {
  EDIT_ACTIONS,
  type EditAction,
  type EditOperation,
} from '@/graph/workflow-edit/edit-types';
import { finiteNumber, isRecord, isUnknownArray, stringOr } from '@/lib/guards';

export const MAX_OPERATIONS = 100;

export interface ParsedOperation {
  readonly action: string;
  readonly operation: EditOperation | null;
}

export interface ParsedEdit {
  readonly title: string;
  readonly name: string;
  readonly operations: readonly ParsedOperation[];
}

export function parseWorkflowEdit(args: string): ParsedEdit | null {
  const raw = parseJsonRecord(args);
  if (raw === null || !isUnknownArray(raw.operations)) return null;
  return {
    title: stringOr(raw.title),
    name: stringOr(raw.name),
    operations: raw.operations.map(parseOperation),
  };
}

export function parseJsonRecord(text: string): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(text);
    return isRecord(value) ? value : null;
  } catch {
    return null;
  }
}

export function nodeRefText(value: unknown): string | undefined {
  if (typeof value === 'number' && Number.isInteger(value)) return String(value);
  return typeof value === 'string' ? value.trim() : undefined;
}

function parseOperation(raw: unknown): ParsedOperation {
  if (!isRecord(raw)) return { action: '', operation: null };
  const action = stringOr(raw.action);
  if (!isEditAction(action)) return { action, operation: null };
  const text = (key: string): string | undefined => {
    const value = raw[key];
    return typeof value === 'string' ? value : undefined;
  };
  const filledText = (key: string): string | undefined => text(key) || undefined;
  return {
    action,
    operation: {
      action,
      ref: filledText('ref'),
      classType: text('classType'),
      after: nodeRefText(raw.after),
      before: filledText('before'),
      node: nodeRefText(raw.node),
      nodes: isUnknownArray(raw.nodes)
        ? raw.nodes.map(nodeRefText).filter((ref) => ref !== undefined)
        : undefined,
      keepLinks: typeof raw.keepLinks === 'boolean' ? raw.keepLinks : undefined,
      input: text('input'),
      output: text('output'),
      from: nodeRefText(raw.from),
      title: text('title'),
      mode: filledText('mode'),
      color: text('color'),
      group: nodeRefText(raw.group),
      width: finiteNumber(raw.width) ?? undefined,
      height: finiteNumber(raw.height) ?? undefined,
      hasValue: 'value' in raw,
      value: raw.value,
    },
  };
}

function isEditAction(value: string): value is EditAction {
  return EDIT_ACTIONS.some((action) => action === value);
}
