import { cva } from 'class-variance-authority';
import { Fragment, useContext } from 'react';

import { AddNodeButton } from '@/components/comfy/flow/AddNodeButton';
import {
  AnchorContext,
  bodyAnchorKey,
  outputAnchorKey,
} from '@/components/comfy/flow/anchor-context';
import { anchorStyle } from '@/components/comfy/flow/card-style';
import { OutputChips } from '@/components/comfy/flow/CardOutputChips';
import { TextHeightHandle } from '@/components/comfy/flow/HeightHandle';
import { hasInputImagePreview } from '@/components/comfy/flow/image-input';
import { InputImagePreview } from '@/components/comfy/flow/InputImagePreview';
import type { CardActions, NodeCardBodyProps } from '@/components/comfy/flow/NodeCard';
import { NodeRow } from '@/components/comfy/flow/NodeRow';
import { appliesValue } from '@/graph/frontend-nodes/frontend-nodes';
import type { NodeRow as NodeRowData, NodeView } from '@/graph/rows';
import type { AnchorRegistry } from '@/hooks/ui/use-anchor-registry';
import { t } from '@/i18n';

function textRowsOf(view: NodeView): NodeRowData[] {
  const texts = view.rows.filter(
    (row) => row.kind === 'widget' && row.multiline && row.target?.kind === 'node',
  );
  const shown = texts.filter((row) => !row.appInput);
  return shown.length > 0 ? shown : texts.slice(0, 1);
}

const insertAbove = cva('group/gap absolute inset-x-0 z-10 flex justify-center', {
  variants: {
    at: { gap: '-top-3 h-3 items-center', edge: 'top-0 h-2 items-start' },
  },
});

function InsertAbove({
  label,
  at,
  onInsert,
}: {
  readonly label: string;
  readonly at: 'gap' | 'edge';
  readonly onInsert: () => void;
}): React.ReactElement {
  return (
    <div className={insertAbove({ at })}>
      <AddNodeButton
        shown="hover"
        label={t('flow.card.insertAboveLabel', { name: label })}
        title={t('flow.card.insertAboveTitle')}
        onClick={onInsert}
        menuAction
      />
    </div>
  );
}

type CardBodyProps = Pick<
  NodeCardBodyProps,
  | 'view'
  | 'onCommit'
  | 'onNeedOptions'
  | 'onDisconnect'
  | 'onAddBefore'
  | 'onToggleAppInput'
  | 'onAddAfter'
> & {
  readonly anchors: AnchorRegistry | null;
  readonly bodyRef: React.Ref<HTMLDivElement>;
  readonly definitionsLoaded: boolean;
  readonly outputChips: boolean;
};

export function CardBody({
  view,
  anchors,
  bodyRef,
  definitionsLoaded,
  outputChips,
  onCommit,
  onNeedOptions,
  onDisconnect,
  onAddBefore,
  onToggleAppInput,
  onAddAfter,
}: CardBodyProps): React.ReactElement {
  return (
    <div ref={bodyRef} className="pt-1">
      <BodyNote view={view} definitionsLoaded={definitionsLoaded} />

      {view.rows.length > 0 ? (
        <div ref={anchors?.register(bodyAnchorKey(view.id))}>
          {view.rows.map((row) => (
            <Fragment key={row.name}>
              <NodeRow
                nodeId={view.id}
                row={row}
                onCommit={onCommit}
                onNeedOptions={onNeedOptions}
                onDisconnect={onDisconnect}
                onAddBefore={onAddBefore}
                onToggleAppInput={onToggleAppInput}
              />
              {hasInputImagePreview(row) ? (
                <InputImagePreview
                  row={row}
                  value={String(row.value)}
                  onPlace={onCommit === undefined ? undefined : (next) => onCommit(row, next)}
                />
              ) : null}
            </Fragment>
          ))}
        </div>
      ) : null}

      <CardFooter view={view} chips={outputChips} onAddAfter={onAddAfter} />
    </div>
  );
}

export function CardEdges({
  view,
  collapsed,
  onResizeText,
  onInsertAbove,
  insertAt,
}: Pick<NodeCardBodyProps, 'view' | 'onResizeText' | 'onInsertAbove'> & {
  readonly collapsed: boolean;
  readonly insertAt: NonNullable<NodeCardBodyProps['insertAt']>;
}): React.ReactElement {
  const onInsertClick = (): void => onInsertAbove?.(view.id);
  return (
    <>
      {collapsed || !onResizeText ? null : (
        <TextHeightHandle
          label={view.displayName}
          rows={textRowsOf(view)}
          onResizeText={onResizeText}
        />
      )}
      {onInsertAbove ? (
        <InsertAbove label={view.displayName} at={insertAt} onInsert={onInsertClick} />
      ) : null}
    </>
  );
}

function BodyNote({
  view,
  definitionsLoaded,
}: {
  readonly view: NodeView;
  readonly definitionsLoaded: boolean;
}): React.ReactElement | null {
  if (view.broken !== undefined) return null;
  if (view.kind === 'unknown') {
    if (!definitionsLoaded) return null;
    return <p className="text-muted-foreground px-3 py-2 text-xs">{unknownNoteOf(view)}</p>;
  }
  return null;
}

function unknownNoteOf(view: NodeView): string {
  if (!view.linked) {
    return t(
      appliesValue(view.classType) ? 'flow.card.unlinkedValue' : 'flow.card.noServerDefinition',
    );
  }
  if (view.unknownKind === 'group-node') return t('flow.card.groupNode');
  if (view.unknownKind === 'presumed-frontend') return t('flow.card.presumedFrontend');
  return t('flow.card.missingDefinition');
}

function CardFooter({
  view,
  chips,
  onAddAfter,
}: { readonly view: NodeView; readonly chips: boolean } & Pick<
  CardActions,
  'onAddAfter'
>): React.ReactElement | null {
  const anchors = useContext(AnchorContext);
  if (view.outputs.length === 0) return null;

  return (
    <div className="group/out relative flex items-start gap-1.5 py-1 pr-3 pl-1">
      <div className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-1.5">
        {chips ? <OutputChips view={view} onAddAfter={onAddAfter} /> : null}
        <span
          ref={anchors?.register(outputAnchorKey(view.id))}
          className="size-2.5 shrink-0 rounded-full"
          style={anchorStyle(view)}
        />
      </div>
    </div>
  );
}
