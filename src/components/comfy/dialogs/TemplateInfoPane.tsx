import { cva } from 'class-variance-authority';
import { X } from 'lucide-react';
import { useState } from 'react';

import {
  BuiltinRequirements,
  TemplateNodeCheck,
} from '@/components/comfy/dialogs/BuiltinRequirements';
import {
  TEMPLATE_INFO_KEY,
  TEMPLATE_INFO_SIZE,
} from '@/components/comfy/dialogs/template-info-layout';
import { EdgeDockToggle } from '@/components/ui/edge-dock-toggle';
import { edgeOverlay } from '@/components/ui/edge-overlay';
import { SidePane } from '@/components/ui/side-pane';
import type { WorkflowTemplate } from '@/graph/template-filter';
import { useComfySrc } from '@/hooks/comfy/use-comfy-src';
import type { TemplateNodeTypes } from '@/hooks/comfy/use-template-node-types';
import { t, type MessageKey } from '@/i18n';
import type { EdgeDock } from '@/lib/edge-overlay';
import { formatBytes } from '@/lib/text';
import { comfyPort } from '@/store/ports/comfy-port';
import { useSettingsStore } from '@/store/use-settings-store';

const thumbnail = cva('bg-muted rounded object-contain', {
  variants: {
    dock: {
      right: 'mb-3 w-full',
      bottom: 'float-left mr-3 mb-2 h-full w-auto max-w-1/2',
    },
  },
});

export interface TemplateInfoOverlayProps {
  readonly ref: React.Ref<HTMLDivElement>;
  readonly template: WorkflowTemplate;
  readonly dock: EdgeDock;
  readonly baseUrl: string;
  readonly nodeTypes: TemplateNodeTypes | null;
  readonly onClose: () => void;
}

export function TemplateInfoOverlay({
  ref,
  template,
  dock,
  baseUrl,
  nodeTypes,
  onClose,
}: TemplateInfoOverlayProps): React.ReactElement {
  const setPaneDock = useSettingsStore((state) => state.setDialogPaneDock);
  const toggleLabel = t(
    dock === 'right' ? 'comfy.template.info.dockBottom' : 'comfy.template.info.dockRight',
  );
  const onDockClick = (): void =>
    setPaneDock(TEMPLATE_INFO_KEY, dock === 'right' ? 'bottom' : 'right');
  const toggle = <EdgeDockToggle dock={dock} label={toggleLabel} onClick={onDockClick} />;

  return (
    <div ref={ref} className={edgeOverlay({ dock })}>
      <SidePane
        paneKey={`${TEMPLATE_INFO_KEY}:${dock}`}
        label={t('comfy.template.info.panel')}
        side={dock}
        defaultSize={TEMPLATE_INFO_SIZE[dock]}
      >
        <aside
          aria-label={t('comfy.template.info.panel')}
          className="flex min-h-0 flex-1 flex-col text-xs"
        >
          <div className="flex h-10 shrink-0 items-center gap-2 border-b px-3">
            <h3 className="min-w-0 truncate font-semibold" title={template.title}>
              {template.title}
            </h3>
            <div className="ml-auto flex shrink-0 items-center gap-1">
              {dock === 'bottom' ? toggle : null}
              <button
                type="button"
                className="text-muted-foreground hover:bg-muted rounded p-1"
                aria-label={t('comfy.template.info.close')}
                onClick={onClose}
              >
                <X className="size-3.5" aria-hidden />
              </button>
            </div>
          </div>
          <TemplateInfoBody
            template={template}
            baseUrl={baseUrl}
            dock={dock}
            nodeTypes={nodeTypes}
          />
        </aside>
      </SidePane>
      {dock === 'right' ? toggle : null}
    </div>
  );
}

function TemplateInfoBody({
  template,
  baseUrl,
  dock,
  nodeTypes,
}: {
  readonly template: WorkflowTemplate;
  readonly baseUrl: string;
  readonly dock: EdgeDock;
  readonly nodeTypes: TemplateNodeTypes | null;
}): React.ReactElement {
  const src = useComfySrc(() => comfyPort().workflows.templateThumbnailSrc(baseUrl, template));
  const fields = fieldsOf(template);

  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-3">
      {src === null ? null : (
        <TemplateThumbnail key={template.name} src={src} title={template.title} dock={dock} />
      )}
      <div className="space-y-3">
        {template.description.length === 0 ? null : (
          <p className="leading-relaxed whitespace-pre-wrap">{template.description}</p>
        )}
        <BuiltinRequirements template={template} place="info" />
        {fields.length === 0 ? null : (
          <dl className="space-y-1.5">
            {fields.map((field) => (
              <div key={field.label} className="flex flex-wrap gap-x-2">
                <dt className="text-muted-foreground">{t(field.label)}</dt>
                <dd className="min-w-0 break-all">{field.value}</dd>
              </div>
            ))}
          </dl>
        )}
        <TemplateNodeCheck check={nodeTypes} />
      </div>
    </div>
  );
}

function TemplateThumbnail({
  src,
  title,
  dock,
}: {
  readonly src: string;
  readonly title: string;
  readonly dock: EdgeDock;
}): React.ReactElement | null {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <img
      src={src}
      alt={t('comfy.template.info.preview', { name: title })}
      decoding="async"
      className={thumbnail({ dock })}
      onError={() => setFailed(true)}
    />
  );
}

function fieldsOf(
  template: WorkflowTemplate,
): ReadonlyArray<{ readonly label: MessageKey; readonly value: string }> {
  const candidates: ReadonlyArray<{ readonly label: MessageKey; readonly value: string }> = [
    { label: 'comfy.template.info.tags', value: template.tags.join(', ') },
    { label: 'comfy.template.info.models', value: template.models.join(', ') },
    { label: 'comfy.template.info.date', value: template.date ?? '' },
    { label: 'comfy.template.info.size', value: formatBytes(template.size) },
    {
      label: 'comfy.template.info.usage',
      value: template.usage === null ? '' : String(template.usage),
    },
  ];
  return candidates.filter((field) => field.value.length > 0);
}
