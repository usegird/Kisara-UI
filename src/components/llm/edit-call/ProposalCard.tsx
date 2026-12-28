import { cva } from 'class-variance-authority';
import { Play } from 'lucide-react';
import { useState } from 'react';

import { entryTitle } from '@/chat/outline';
import type {
  AppliedEdit,
  EditChange,
  EditProposal,
  EditSkipReason,
  EditStep,
} from '@/chat/prompt-edit';
import { changeTextsOf, type ChangeTexts } from '@/chat/prompt-edit-steps';
import type { EditCallState } from '@/chat/types';
import { Button } from '@/components/ui/button';
import { t, type MessageKey } from '@/i18n';

const triangle = cva('size-2.5 shrink-0 fill-current transition-transform', {
  variants: { open: { true: 'rotate-90', false: '' } },
});

const changeText = cva(
  'bg-background/60 mt-0.5 max-h-60 overflow-auto rounded-sm p-1.5 font-sans whitespace-pre-wrap',
  { variants: { side: { before: 'text-muted-foreground', after: '' } } },
);

const STATE_TEXT: Readonly<Partial<Record<EditCallState, MessageKey>>> = {
  pending: 'llm.advisor.notApplied',
  reverted: 'llm.advisor.reverted',
};

const SKIP_TEXT: Readonly<Record<EditSkipReason, MessageKey>> = {
  notFound: 'llm.advisor.skip.notFound',
  headMismatch: 'llm.advisor.skip.headMismatch',
  findCount: 'llm.advisor.skip.findCount',
  marker: 'llm.advisor.skip.marker',
  noDictionary: 'llm.advisor.skip.noDictionary',
  entryMismatch: 'llm.advisor.skip.entryMismatch',
  notAllowed: 'llm.advisor.skip.notAllowed',
};

export interface ProposalCardProps {
  readonly proposal: EditProposal;
  readonly state: EditCallState;
  readonly itemName: (index: number | null, find: string | null) => string;
  readonly skips?: AppliedEdit['skips'] | undefined;
  readonly replaced?: readonly number[] | undefined;
  readonly steps?: readonly EditStep[] | undefined;
  readonly latest: boolean;
  readonly dropped?: number;
  readonly onRevert: (() => void) | null;
}

export function ProposalCard({
  proposal,
  state,
  itemName,
  skips = [],
  replaced = [],
  steps,
  latest,
  dropped = 0,
  onRevert,
}: ProposalCardProps): React.ReactElement {
  const [chosen, setChosen] = useState<boolean | null>(null);
  const comparing = latest && steps !== undefined;
  const open = chosen ?? comparing;
  const title =
    proposal.title.trim().length > 0 ? proposal.title.trim() : t('llm.advisor.untitled');
  const stateText = STATE_TEXT[state];
  return (
    <section className="bg-muted/40 rounded-md border p-2" aria-label={title}>
      <h3 className="text-sm font-medium">
        <button
          type="button"
          className="hover:bg-accent/50 flex w-full items-center gap-1.5 rounded-sm px-1 text-left"
          aria-expanded={open}
          onClick={() => setChosen(!open)}
        >
          <Play className={triangle({ open })} aria-hidden />
          <span className="min-w-0 flex-1">{title}</span>
        </button>
      </h3>
      <ul className="mt-1 flex flex-col gap-1 px-1">
        {proposal.changes.map((change, index) => (
          <ChangeRow
            key={`${change.target}-${String(index)}`}
            label={changeLabel(change, itemName, replaced.includes(index))}
            texts={changeTextsOf(
              change,
              comparing ? steps.find((step) => step.at === index) : undefined,
            )}
            skip={skips.find((item) => item.at === index)?.reason}
            open={open}
          />
        ))}
      </ul>
      {dropped === 0 ? null : (
        <p className="text-destructive mt-1 px-1 text-xs">
          {t('llm.advisor.dropped', { count: dropped })}
        </p>
      )}
      {stateText === undefined && onRevert === null ? null : (
        <div className="mt-2 flex items-center justify-end gap-2">
          {stateText === undefined ? null : (
            <span className="text-muted-foreground text-xs">{t(stateText)}</span>
          )}
          {onRevert === null ? null : (
            <Button variant="outline" size="xs" onClick={onRevert}>
              {t('llm.advisor.revert')}
            </Button>
          )}
        </div>
      )}
    </section>
  );
}

function ChangeRow({
  label,
  texts,
  skip,
  open,
}: {
  readonly label: string;
  readonly texts: ChangeTexts;
  readonly skip: EditSkipReason | undefined;
  readonly open: boolean;
}): React.ReactElement {
  const { before, after } = texts;
  return (
    <li className="min-w-0 text-xs">
      <div className="flex min-w-0 flex-wrap gap-x-2">
        <span className="min-w-0 font-medium [overflow-wrap:anywhere]">{label}</span>
        {open || after === null ? null : (
          <span className="text-muted-foreground max-w-full min-w-0 truncate">
            {after.split('\n', 1)[0]}
          </span>
        )}
      </div>
      {skip === undefined ? null : <p className="text-destructive">{t(SKIP_TEXT[skip])}</p>}
      {open && before !== null ? (
        <>
          <p className="text-muted-foreground mt-0.5">{t('llm.advisor.before')}</p>
          <pre className={changeText({ side: 'before' })}>{before}</pre>
        </>
      ) : null}
      {open && after !== null ? (
        <>
          {before === null ? null : (
            <p className="text-muted-foreground mt-0.5">{t('llm.advisor.after')}</p>
          )}
          <pre className={changeText({ side: 'after' })}>{after}</pre>
        </>
      ) : null}
    </li>
  );
}

export function InvalidProposal({ raw }: { readonly raw: string }): React.ReactElement {
  return (
    <div className="rounded-md border border-dashed p-2">
      <p className="text-muted-foreground text-xs">{t('llm.advisor.invalid')}</p>
      <pre className="mt-1 max-h-40 overflow-auto font-mono text-3xs whitespace-pre-wrap">
        {raw}
      </pre>
    </div>
  );
}

export function PendingProposal(): React.ReactElement {
  return <p className="text-muted-foreground text-xs">{t('llm.advisor.pending')}</p>;
}

function changeLabel(
  change: EditChange,
  itemName: (index: number | null, find: string | null) => string,
  replacing: boolean,
): string {
  switch (change.target) {
    case 'message':
      return t('llm.advisor.targets.item', { name: itemName(change.index, change.find) });
    case 'removeMessage':
      return t('llm.advisor.targets.removeItem', { name: itemName(change.index, change.find) });
    case 'newItem':
      return t(replacing ? 'llm.advisor.targets.replaceItem' : 'llm.advisor.targets.newItem', {
        name: change.name,
      });
    case 'prefill':
      return t('llm.advisor.targets.prefill');
    case 'character':
      return t('llm.advisor.targets.character', {
        field: t(`llm.advisor.fields.${change.field}`),
      });
    case 'dictionary':
      return dictionaryLabel(change, replacing);
  }
}

function dictionaryLabel(
  change: Extract<EditChange, { target: 'dictionary' }>,
  replacing: boolean,
): string {
  const book = bookLabel(change);
  if (change.action === 'add') {
    const key = replacing
      ? 'llm.advisor.targets.dictionaryReplace'
      : 'llm.advisor.targets.dictionaryAdd';
    return t(key, { book, keys: addedKeysLabel(change) });
  }
  const entry = String(change.entry ?? 0);
  return change.action === 'remove'
    ? t('llm.advisor.targets.dictionaryRemove', { book, entry, title: change.current })
    : t('llm.advisor.targets.dictionaryUpdate', { book, entry, title: change.current });
}

function addedKeysLabel(change: Extract<EditChange, { target: 'dictionary' }>): string {
  if (change.constant !== true) return (change.keys ?? []).join(', ');
  const title = entryTitle({ comment: change.comment ?? '', content: '' });
  return title.length > 0 ? `【${title}】` : t('llm.advisor.constant');
}

function bookLabel(change: Extract<EditChange, { target: 'dictionary' }>): string {
  if (change.scope === 'global') return t('llm.advisor.book.global', { name: change.dictionary });
  const book =
    change.dictionary.length === 0
      ? t('llm.advisor.book.chatFirst')
      : t('llm.advisor.book.chat', { name: change.dictionary });
  if (change.dialog === undefined) return book;
  return t(change.dialog ? 'llm.advisor.book.dialogShow' : 'llm.advisor.book.dialogHide', { book });
}
