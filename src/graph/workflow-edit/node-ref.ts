import { scopedId, unscopedId } from '@/graph/subgraph-level';
import type { NodeId } from '@/graph/types';

export function nodeRefOf(id: NodeId): string {
  const scoped = unscopedId(id);
  return scoped === null ? String(id) : `${String(scoped.instanceId)}:${String(scoped.innerId)}`;
}

export function parseNodeRef(ref: string): NodeId | null {
  const match = /^(\d+)(?::(\d+))?$/.exec(ref);
  if (match === null) return null;
  const outer = Number(match[1]);
  return match[2] === undefined ? outer : scopedId(outer, Number(match[2]));
}
