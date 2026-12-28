import { orderedNodeIds } from '@/graph/order';
import { innerCardNumbers } from '@/graph/subgraph-display';
import { subgraphLevel } from '@/graph/subgraph-level';
import type { NodeId, Workflow } from '@/graph/types';
import { parseNodeRef } from '@/graph/workflow-edit/node-ref';

export type CardNumbers = ReadonlyMap<NodeId, string>;

export function cardNumbersOf(workflow: Workflow): CardNumbers {
  const numbers = new Map<NodeId, string>();
  const outer = innerCardNumbers(workflow);
  for (const id of orderedNodeIds(workflow)) {
    const number = outer.get(id);
    if (number === undefined) continue;
    numbers.set(id, `#${String(number)}`);
    const level = subgraphLevel(workflow, id);
    if (level === null) continue;
    for (const [innerId, inner] of innerCardNumbers(level)) {
      numbers.set(innerId, `#${String(number)}.${String(inner)}`);
    }
  }
  return numbers;
}

export function cardOfRef(numbers: CardNumbers, ref: string): string | undefined {
  const id = parseNodeRef(ref);
  return id === null ? undefined : numbers.get(id);
}

export function nodeIdOfCard(numbers: CardNumbers, card: string): NodeId | null {
  for (const [id, number] of numbers) if (number === card) return id;
  return null;
}
