import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import type { PromptNodeRef } from '@/graph/missing-node-bypass';
import type { NodeView } from '@/graph/rows';
import type { NodeDefinitionMap, Workflow } from '@/graph/types';
import { useNodeViews } from '@/hooks/flow/use-node-views';
import { t, type MessageKey } from '@/i18n';
import { innerHeadingOf } from '@/queue/run-report';
import { runningNodeLabel, type RunningNodeLabel } from '@/queue/running-node';
import { useDefinitionsStore } from '@/store/use-definitions-store';
import { useGraphStore } from '@/store/use-graph-store';
import { useMissingBypassStore } from '@/store/use-missing-bypass-store';

const LIST_HEADING = 'text-muted-foreground mt-3 text-xs';
const LIST = 'max-h-40 overflow-y-auto text-sm';
const PROMPT_ID_SEPARATOR = ':';

interface UnrunnableRow {
  readonly node: PromptNodeRef;
  readonly reason: MessageKey;
}

export function MissingBypassDialog(): React.ReactElement {
  const question = useMissingBypassStore((state) => state.question);
  const answer = useMissingBypassStore((state) => state.answer);
  return (
    <ConfirmDialog
      open={question !== null}
      title={t('run.missingNodes.title')}
      description={t(
        question !== null && question.convertible.length > 0
          ? 'run.missingNodes.bodyConvertible'
          : 'run.missingNodes.body',
      )}
      confirmLabel={t('run.missingNodes.confirm')}
      onConfirm={() => answer(true)}
      onCancel={() => answer(false)}
    >
      {question === null ? null : (
        <UnrunnableList
          rows={[
            ...question.missing.map((node) => ({
              node,
              reason: 'run.missingNodes.reasonNotInstalled' as const,
            })),
            ...question.convertible.map((node) => ({
              node,
              reason: 'run.missingNodes.reasonConvertible' as const,
            })),
            ...question.dependents.map((node) => ({
              node,
              reason: 'run.missingNodes.reasonDependent' as const,
            })),
          ]}
        />
      )}
    </ConfirmDialog>
  );
}

function UnrunnableList({ rows }: { readonly rows: readonly UnrunnableRow[] }): React.ReactElement {
  const views = useNodeViews({ includeHidden: true });
  const workflow = useGraphStore((state) => state.workflow);
  const definitions = useDefinitionsStore((state) => state.definitions);
  return (
    <>
      <p className={LIST_HEADING}>{t('run.missingNodes.listHeading')}</p>
      <ul className={LIST}>
        {rows.map(({ node, reason }) => {
          const label = labelOf(views, workflow, definitions, node);
          const reasonText = t(reason);
          const full =
            label.index === null
              ? t('run.missingNodes.rowUnnumbered', { name: label.name, reason: reasonText })
              : t('run.missingNodes.row', {
                  index: label.index,
                  name: label.name,
                  reason: reasonText,
                });
          return (
            <li key={node.id} className="truncate" title={full}>
              {label.index === null ? null : (
                <span className="bg-muted mr-1 rounded px-1 tabular-nums">{`#${label.index}`}</span>
              )}
              {label.name} <span className="text-muted-foreground text-xs">{reasonText}</span>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function labelOf(
  views: readonly NodeView[],
  workflow: Workflow | null,
  definitions: NodeDefinitionMap,
  node: PromptNodeRef,
): RunningNodeLabel {
  const heading =
    workflow !== null && node.id.includes(PROMPT_ID_SEPARATOR)
      ? innerHeadingOf(views, workflow, definitions, node.id)
      : runningNodeLabel(views, node.id);
  return heading === null || heading.index === null
    ? { index: null, name: node.classType }
    : heading;
}
