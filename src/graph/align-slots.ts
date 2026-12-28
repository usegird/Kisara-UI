import { withAutogrowSlots } from '@/graph/autogrow';
import { withAppliedTypes } from '@/graph/frontend-nodes/value-relink';
import { withMatchedTypes } from '@/graph/match-types';
import { unpinMoved } from '@/graph/node-flags';
import type { NodeDefinitionMap, Workflow } from '@/graph/types';

export function alignSlots(
  before: Workflow,
  after: Workflow,
  definitions: NodeDefinitionMap,
): Workflow {
  const slotted = withAutogrowSlots(after, definitions);
  const applied = withAppliedTypes(before, slotted, definitions);
  return unpinMoved(before, withMatchedTypes(applied, definitions));
}
