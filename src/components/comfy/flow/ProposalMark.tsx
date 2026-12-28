import { cva } from 'class-variance-authority';
import { ArrowUpDown, Minus, Pencil, Plus } from 'lucide-react';
import { use } from 'react';

import { ProposalFaceContext } from '@/components/comfy/flow/proposal-context';
import { ProposalAccept } from '@/components/comfy/flow/ProposalAccept';
import type { NodeId } from '@/graph/types';
import type { CardNumbers } from '@/graph/workflow-edit/card-numbers';
import type { ChangeKind, RowChange, RowSide } from '@/graph/workflow-edit/proposal-diff';
import { useRowChange } from '@/hooks/flow/use-proposal';
import { t, type MessageKey } from '@/i18n';
import { changedLinesOf } from '@/lib/shared-lines';

const KIND_LABELS: Readonly<Record<ChangeKind, MessageKey>> = {
  added: 'proposal.kind.added',
  changed: 'proposal.kind.changed',
  removed: 'proposal.kind.removed',
};
const KIND_ICONS = { added: Plus, changed: Pencil, removed: Minus } as const;

const outline = cva('pointer-events-none absolute -inset-0.5 z-10 rounded-md border-2', {
  variants: {
    kind: {
      added: 'border-success',
      changed: 'border-warning',
      removed: 'border-destructive bg-background/50 border-dashed',
    },
  },
});

const badge = cva(
  `text-foreground bg-background inline-flex items-center gap-0.5 rounded border px-1 text-[11px]
    leading-4 whitespace-nowrap`,
  {
    variants: {
      kind: {
        added: 'border-success',
        changed: 'border-warning',
        removed: 'border-destructive border-dashed',
      },
    },
  },
);

const oldValue = cva('text-muted-foreground max-w-full text-[11px]', {
  variants: {
    chip: {
      true: 'bg-muted inline-flex items-center gap-1.5 truncate rounded-full border px-2',
      false: 'line-clamp-4 whitespace-pre-line [overflow-wrap:anywhere]',
    },
    struck: { true: 'line-through', false: '' },
  },
});

interface CardProposalMarkProps {
  readonly nodeId: NodeId;
  readonly listsRows: boolean;
}

export function CardProposalMark({ nodeId, listsRows }: CardProposalMarkProps): React.ReactNode {
  const face = use(ProposalFaceContext);
  const change = face?.diff.nodes.get(nodeId);
  if (face === null || change === undefined) return null;
  return (
    <>
      <div className={outline({ kind: change.kind })} aria-hidden />
      <div className="flex flex-col gap-0.5 px-1 py-1 text-[11px]">
        <span className="flex items-center gap-1">
          <KindBadge kind={change.kind} />
          {change.moved ? (
            <span className={badge({ kind: 'changed' })}>
              <ArrowUpDown className="size-3" aria-hidden />
              {t('proposal.kind.moved')}
            </span>
          ) : null}
          <ProposalAccept nodeId={nodeId} />
        </span>
        {!listsRows || change.rows.length === 0 ? null : (
          <ul className="flex flex-col gap-0.5">
            {change.rows.map(({ input, from, to }) => (
              <li key={input} className="flex flex-wrap items-center gap-1">
                <span className="text-muted-foreground">{input}</span>
                <OldValue from={from} to={to} numbers={face.numbers} />
                <span className="line-clamp-4 [overflow-wrap:anywhere]">
                  {sideText(to, face.numbers)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

interface RowProposalMarkProps {
  readonly nodeId: NodeId;
  readonly input: string;
}

export function RowProposalMark({ nodeId, input }: RowProposalMarkProps): React.ReactNode {
  const change = useRowChange(nodeId, input);
  return change === undefined ? null : <ChangedRow change={change} />;
}

function ChangedRow({ change }: { readonly change: RowChange }): React.ReactNode {
  const face = use(ProposalFaceContext);
  if (face === null) return null;
  return (
    <div data-proposal-row className="flex pb-0.5">
      <OldValue from={change.from} to={change.to} numbers={face.numbers} />
    </div>
  );
}

interface OldValueProps {
  readonly from: RowSide;
  readonly to: RowSide;
  readonly numbers: CardNumbers;
}

function OldValue({ from, to, numbers }: OldValueProps): React.ReactElement {
  const full = sideText(from, numbers);
  const isEmpty = from.origin === null && from.text.length === 0;
  const changed =
    from.origin === null && to.origin === null ? changedLinesOf(from.text, to.text).from : full;
  return (
    <>
      <span className="sr-only">{t('proposal.oldValue')}</span>
      <del className={oldValue({ chip: from.origin !== null, struck: !isEmpty })} title={full}>
        {changed.length === 0 ? full : changed}
      </del>
    </>
  );
}

function sideText({ origin, text }: RowSide, numbers: CardNumbers): string {
  if (origin === null) return text.length === 0 ? t('proposal.none') : text;
  return `${numbers.get(origin.nodeId) ?? ''} ${text}`.trim();
}

export function AppInputProposalMark({ fieldKey }: { readonly fieldKey: string }): React.ReactNode {
  const diff = use(ProposalFaceContext)?.diff;
  const change = diff?.appInputs.get(fieldKey);
  if (diff === undefined || change === undefined) return null;
  const { kind, from, nodeId } = change;
  return (
    <span className="col-span-full flex flex-wrap items-center gap-1 pt-0.5">
      <KindBadge kind={kind} />
      {from === null ? null : (
        <>
          <span className="sr-only">{t('proposal.oldValue')}</span>
          <del className={oldValue({ chip: false, struck: from.length > 0 })} title={from}>
            {from.length === 0 ? t('proposal.none') : from}
          </del>
        </>
      )}
      {diff.nodes.has(nodeId) ? null : <ProposalAccept nodeId={nodeId} />}
    </span>
  );
}

export function GroupProposalMark({ groupKey }: { readonly groupKey: string }): React.ReactNode {
  const kind = use(ProposalFaceContext)?.diff.groups.get(groupKey);
  return kind === undefined ? null : <KindBadge kind={kind} />;
}

function KindBadge({ kind }: { readonly kind: ChangeKind }): React.ReactElement {
  const Icon = KIND_ICONS[kind];
  return (
    <span className={badge({ kind })}>
      <Icon className="size-3" aria-hidden />
      {t(KIND_LABELS[kind])}
    </span>
  );
}
