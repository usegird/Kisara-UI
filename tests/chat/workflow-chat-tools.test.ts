import { describe, expect, it } from 'vitest';

import {
  CREATE_WORKFLOW_TOOL,
  EDIT_WORKFLOW_TOOL,
  WORKFLOW_CHAT_TOOLS,
} from '@/chat/workflow-chat-tools';
import { EDIT_ACTIONS } from '@/graph/workflow-edit/edit-types';
import { isRecord } from '@/lib/guards';

function actionEnumOf(value: unknown): readonly unknown[] | null {
  if (Array.isArray(value)) {
    return value.map(actionEnumOf).find((found) => found !== null) ?? null;
  }
  if (!isRecord(value)) return null;
  const action = value.action;
  if (isRecord(action) && Array.isArray(action.enum)) return action.enum as readonly unknown[];
  return actionEnumOf(Object.values(value));
}

describe('ワークフローを直すツールの定義', () => {
  it.each([EDIT_WORKFLOW_TOOL, CREATE_WORKFLOW_TOOL])(
    '%s の操作の種類は、読み取る側の種類と同じ',
    (name) => {
      const definition = WORKFLOW_CHAT_TOOLS.find((tool) => tool.function.name === name);
      expect(actionEnumOf(definition?.function.parameters)).toEqual([...EDIT_ACTIONS]);
    },
  );
});
