import type { ProgressNodeState } from '@/port/run';
import type { ExecutionError, ExecutionSnapshot } from '@/queue/execution-state';

export interface TabRun {
  readonly ran: boolean;
  readonly nodeStates: Readonly<Record<string, ProgressNodeState>>;
  readonly error: ExecutionError | null;
  readonly unknown: boolean;
}

export interface WatchedTask {
  readonly promptId: string;
  readonly runningNode: string | null;
  readonly nodeStates: Readonly<Record<string, ProgressNodeState>>;
  readonly cachedNodes: readonly string[];
  readonly totalNodes: number | null;
}

const NO_TAB_RUN: TabRun = { ran: false, nodeStates: {}, error: null, unknown: false };

export function runOwnerOf(snapshot: ExecutionSnapshot): string | null {
  if (snapshot.promptId === null) return snapshot.attemptTab;
  return snapshot.ownerTabs[snapshot.promptId] ?? null;
}

export function tabRunOf(snapshot: ExecutionSnapshot, tabId: string | null): TabRun {
  if (tabId === null || runOwnerOf(snapshot) !== tabId) return NO_TAB_RUN;
  return {
    ran: true,
    nodeStates: snapshot.nodeStates,
    error: snapshot.error,
    unknown: snapshot.status === 'unknown',
  };
}

export function watchedTaskOf(snapshot: ExecutionSnapshot): WatchedTask | null {
  const { promptId } = snapshot;
  if (promptId === null) return null;
  return {
    promptId,
    runningNode: snapshot.runningNode,
    nodeStates: snapshot.nodeStates,
    cachedNodes: snapshot.cachedNodes,
    totalNodes: snapshot.promptNodesById[promptId]?.length ?? null,
  };
}
