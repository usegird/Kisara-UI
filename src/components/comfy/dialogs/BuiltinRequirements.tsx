import { cva } from 'class-variance-authority';
import { CircleCheck, Loader2, TriangleAlert } from 'lucide-react';
import { useEffect, useState } from 'react';

import { missingBuiltinNodes, missingNodeTypesOf } from '@/graph/builtin-workflows';
import type { WorkflowTemplate } from '@/graph/template-filter';
import type { NodeDefinitionMap } from '@/graph/types';
import type { TemplateNodeTypes } from '@/hooks/comfy/use-template-node-types';
import { t } from '@/i18n';
import { useDefinitionsStore } from '@/store/use-definitions-store';

const requirementsRow = cva(
  `border-border text-muted-foreground flex items-start gap-1.5 border-t pt-2 text-xs
  leading-relaxed`,
  { variants: { place: { card: 'mt-auto w-full', info: 'mt-1' } } },
);

const INFO_ROW = requirementsRow({ place: 'info' });

type RequirementsPlace = 'card' | 'info';

const mark = cva('mt-0.5 shrink-0', {
  variants: { met: { true: 'text-success', false: 'text-destructive' } },
});

interface MissingCheck {
  readonly definitions: NodeDefinitionMap;
  readonly missing: readonly string[] | null;
}

export function BuiltinRequirements({
  template,
  place = 'card',
}: {
  readonly template: WorkflowTemplate;
  readonly place?: RequirementsPlace;
}): React.ReactElement | null {
  const definitions = useDefinitionsStore((state) => state.definitions);
  const [checked, setChecked] = useState<MissingCheck | null>(null);
  const { name, requirements } = template;

  useEffect(() => {
    if (requirements === undefined || definitions.size === 0) return;
    let active = true;
    void missingBuiltinNodes(name, definitions).then((missing) => {
      if (active) setChecked({ definitions, missing });
    });
    return () => {
      active = false;
    };
  }, [name, requirements, definitions]);

  if (requirements === undefined) return null;
  const missing = checked?.definitions === definitions ? checked.missing : null;

  return (
    <span className={requirementsRow({ place })}>
      <RequirementsMark missing={missing} />
      <span>{requirements}</span>
    </span>
  );
}

export interface TemplateNodeCheckProps {
  readonly check: TemplateNodeTypes | null;
}

export function TemplateNodeCheck({ check }: TemplateNodeCheckProps): React.ReactElement | null {
  const definitions = useDefinitionsStore((state) => state.definitions);
  if (check === null || definitions.size === 0) return null;

  if (check.status === 'loading') {
    return (
      <span className={INFO_ROW} role="status">
        <Loader2 className="mt-0.5 size-3.5 shrink-0 motion-safe:animate-spin" aria-hidden />
        <span>{t('comfy.template.info.nodes.checking')}</span>
      </span>
    );
  }
  if (check.status === 'error') {
    return <span className={INFO_ROW}>{t('comfy.template.info.nodes.failed')}</span>;
  }
  const missing = missingNodeTypesOf(check.types, definitions);
  return (
    <span className={INFO_ROW}>
      <RequirementsMark missing={missing} labelled={false} />
      <span className="min-w-0 break-all">
        {missing.length === 0
          ? t('comfy.template.info.nodes.met')
          : t('comfy.template.requirements.required', { names: missing.join(', ') })}
      </span>
    </span>
  );
}

function RequirementsMark({
  missing,
  labelled = true,
}: {
  readonly missing: readonly string[] | null;
  readonly labelled?: boolean;
}): React.ReactElement | null {
  if (missing === null) return null;
  const met = missing.length === 0;
  const label = met
    ? t('comfy.connect.requirementsMet')
    : t('comfy.connect.requirementsMissing', { names: missing.join(', ') });
  return (
    <span title={labelled ? label : undefined} className={mark({ met })}>
      {met ? (
        <CircleCheck className="size-3.5" aria-hidden />
      ) : (
        <TriangleAlert className="size-3.5" aria-hidden />
      )}
      {labelled ? <span className="sr-only">{label}</span> : null}
    </span>
  );
}
