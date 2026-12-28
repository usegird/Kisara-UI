import { cva } from 'class-variance-authority';
import { Check } from 'lucide-react';
import { use } from 'react';

import { ProposalFaceContext } from '@/components/comfy/flow/proposal-context';
import { toastError, toastSuccess } from '@/components/ui/toast-manager';
import type { NodeId } from '@/graph/types';
import { useProposalReceiving } from '@/hooks/flow/use-proposal';
import { t } from '@/i18n';
import { guardPress } from '@/lib/press-guard';
import { acceptProposalNode } from '@/store/chat/proposal-decide';

const acceptButton = cva(
  `bg-toast-success pointer-events-auto text-white relative z-20 ml-auto inline-flex
    items-center gap-1 rounded px-2 py-0.5 text-xs font-medium select-none`,
  { variants: { receiving: { true: 'cursor-default opacity-40', false: 'cursor-pointer' } } },
);

export function ProposalAccept({ nodeId }: { readonly nodeId: NodeId }): React.ReactNode {
  const face = use(ProposalFaceContext);
  const receiving = useProposalReceiving();
  if (face === null || !face.acceptable) return null;
  const { numbers } = face;
  const accept = guardPress(`proposal-accept:${String(nodeId)}`, () => {
    const { outcome, nodes } = acceptProposalNode(nodeId);
    if (outcome === 'changed') toastError(t('proposal.changedMeanwhile'));
    if (outcome !== 'done') return;
    const cards = [...numbers].flatMap(([id, number]) => (nodes.has(id) ? number : []));
    toastSuccess(t('proposal.accepted', { nodes: cards.join(', ') }));
  });
  const onPress = (): void => {
    if (!receiving) accept();
  };
  return (
    <span
      role="button"
      tabIndex={0}
      data-proposal-action
      className={acceptButton({ receiving })}
      aria-disabled={receiving}
      aria-label={t('proposal.acceptLabel', { node: numbers.get(nodeId) ?? '' })}
      title={t(receiving ? 'proposal.receiving' : 'proposal.acceptHint')}
      onClick={(event) => {
        event.stopPropagation();
        onPress();
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        event.stopPropagation();
        onPress();
      }}
    >
      <Check className="size-3" aria-hidden />
      {t('proposal.accept')}
    </span>
  );
}
