import { appliesValue } from '@/graph/frontend-nodes/frontend-nodes';
import {
  appliedValueOf,
  firstTargetOf,
  type LevelIndex,
} from '@/graph/frontend-nodes/value-definition';
import { WIDGET_TYPES } from '@/graph/node-definition';
import { slotTypeName, type WorkflowNode } from '@/graph/types';

const ANY_TYPE = '*';

export interface AppliedValue {
  readonly applied: unknown;
  readonly type: string;
}

export function valueOutputType(level: LevelIndex, node: WorkflowNode): string | null {
  if (!appliesValue(node.type)) return null;
  const target = firstTargetOf(level, node);
  return target === null ? ANY_TYPE : slotTypeName(target.input.type);
}

export function appliedSourceOf(level: LevelIndex, node: WorkflowNode): AppliedValue | null {
  const type = valueOutputType(level, node);
  return type === null ? null : { applied: appliedValueOf(node), type };
}

export function canFeed(node: WorkflowNode, inputType: string, isField: boolean): boolean {
  return !appliesValue(node.type) || isField || valueTypeOf(inputType) !== null;
}

export function valueTypeOf(type: string): string | null {
  return (
    type
      .split(',')
      .find((member) => WIDGET_TYPES.has(member.trim()))
      ?.trim() ?? null
  );
}
