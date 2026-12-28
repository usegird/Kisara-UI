import { describe, expect, it } from 'vitest';

import { INITIAL_EXECUTION, type ExecutionSnapshot } from '@/queue/execution-state';
import { runOwnerOf, tabRunOf, watchedTaskOf } from '@/queue/run-scope';

const RUN_OF_B: ExecutionSnapshot = {
  ...INITIAL_EXECUTION,
  status: 'running',
  promptId: 'p1',
  runningNode: '888',
  nodeStates: { '888': 'running' },
  error: { node: '3', message: 'boom' },
  ownerTabs: { p1: 'B' },
  promptNodesById: { p1: ['888', '3'] },
};

describe('タブの入口', () => {
  it('投げたタブには実行の状況を返し、ほかのタブには空を返す', () => {
    expect(tabRunOf(RUN_OF_B, 'B').nodeStates).toEqual({ '888': 'running' });
    expect(tabRunOf(RUN_OF_B, 'B').error?.node).toBe('3');

    const other = tabRunOf(RUN_OF_B, 'A');
    expect([other.ran, other.error, Object.keys(other.nodeStates)]).toEqual([false, null, []]);
    expect(tabRunOf(RUN_OF_B, 'A')).toBe(other);
  });

  it('持ち主の分からない実行（ほかの画面の実行）は、どのタブにも出さない', () => {
    expect(runOwnerOf({ ...RUN_OF_B, ownerTabs: {} })).toBeNull();
    expect(tabRunOf({ ...RUN_OF_B, ownerTabs: {} }, 'B').ran).toBe(false);
  });

  it('受理される前に落ちた失敗は、その試みを投げたタブのもの', () => {
    const rejected: ExecutionSnapshot = {
      ...INITIAL_EXECUTION,
      status: 'failed',
      attemptTab: 'A',
      error: { node: null, message: 'no output' },
    };
    expect(tabRunOf(rejected, 'A').error?.message).toBe('no output');
    expect(tabRunOf(rejected, 'B').error).toBeNull();
  });
});

describe('タスクの入口', () => {
  it('見ている実行の id と、処理中のノード・分母を返す。見ていなければ null', () => {
    const task = watchedTaskOf(RUN_OF_B);
    expect([task?.promptId, task?.runningNode, task?.totalNodes]).toEqual(['p1', '888', 2]);
    expect(watchedTaskOf(INITIAL_EXECUTION)).toBeNull();
  });
});
