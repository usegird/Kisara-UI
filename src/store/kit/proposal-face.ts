import { emptyWorkflow } from '@/graph/normalize';
import type { ApiPromptDiagnostic } from '@/graph/to-api-prompt';
import type { NodeDefinitionMap, Workflow } from '@/graph/types';
import { cardNumbersOf, type CardNumbers } from '@/graph/workflow-edit/card-numbers';
import { draftProblems } from '@/graph/workflow-edit/edit-result';
import type { EditDraft } from '@/graph/workflow-edit/edit-types';
import { proposalDiff, type ProposalDiff } from '@/graph/workflow-edit/proposal-diff';
import { proposalView } from '@/graph/workflow-edit/proposal-view';
import type { WorkflowProposal } from '@/store/use-workflow-proposal-store';

export interface ProposalFace {
  readonly workflow: Workflow;
  readonly diff: ProposalDiff;
  readonly numbers: CardNumbers;
  readonly acceptable: boolean;
  readonly problems: readonly ApiPromptDiagnostic[];
}

const cache = new WeakMap<
  EditDraft,
  {
    readonly base: Workflow | null;
    readonly definitions: NodeDefinitionMap;
    readonly face: ProposalFace;
  }
>();

export function proposalFaceOf(
  proposal: WorkflowProposal,
  definitions: NodeDefinitionMap,
): ProposalFace {
  const { draft, baseValues, newName } = proposal;
  const known = cache.get(draft);
  if (known?.definitions === definitions && known.base === proposal.base) return known.face;
  const base = newName === null && proposal.base !== null ? proposal.base : emptyWorkflow();
  const diff = proposalDiff(
    { workflow: base, values: newName === null ? baseValues : new Map() },
    draft,
    definitions,
  );
  const workflow = proposalView(base, draft.workflow, diff);
  const numbers = cardNumbersOf(workflow);
  const face = {
    workflow,
    diff,
    numbers,
    acceptable: newName === null,
    problems: draftProblems(draft.workflow, definitions, numbers),
  };
  cache.set(draft, { base: proposal.base, definitions, face });
  return face;
}
