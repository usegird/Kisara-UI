import {
  Clapperboard,
  FilePlus,
  FileUp,
  ImageUpscale,
  LayoutTemplate,
  Route,
  WandSparkles,
  type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';

import { BuiltinRequirements } from '@/components/comfy/dialogs/BuiltinRequirements';
import {
  SDXL_A1111_NAME,
  SDXL_I2I_UPSCALE_NAME,
  SDXL_UPSCALE_TOUR,
} from '@/components/comfy/tour-sdxl-upscale';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { tourStartCard } from '@/components/ui/tour-anchors';
import { builtinTemplateSection, LTX_I2V_NAME } from '@/graph/builtin-workflows';
import type { WorkflowTemplate } from '@/graph/template-filter';
import { t } from '@/i18n';
import { guardPress } from '@/lib/press-guard';
import { useSettingsStore } from '@/store/use-settings-store';
import { useTourStore } from '@/store/use-tour-store';

const CARD = `bg-muted/40 hover:bg-muted flex min-w-0 flex-col items-start gap-1.5
  rounded-lg p-4 pt-[13px] text-left focus-visible:outline-2`;

const LIST_GAP_PX = 24;

const BUILTIN_ICONS: Readonly<Record<string, LucideIcon>> = {
  [SDXL_A1111_NAME]: WandSparkles,
  [SDXL_I2I_UPSCALE_NAME]: ImageUpscale,
  [LTX_I2V_NAME]: Clapperboard,
};

export interface WorkflowStartCardsProps {
  readonly onOpenEmpty: () => void;
  readonly onOpenFile: () => void;
  readonly onOpenTemplate: () => void;
  readonly onOpenBuiltin: (template: WorkflowTemplate) => void;
}

export function WorkflowStartCards({
  onOpenEmpty,
  onOpenFile,
  onOpenTemplate,
  onOpenBuiltin,
}: WorkflowStartCardsProps): React.ReactElement {
  const listWidth = useSettingsStore((state) => state.chatSidebarWidth);
  const builtins = builtinTemplateSection().templates;

  return (
    <div
      className="absolute inset-0 z-10 flex overflow-auto p-6"
      style={{ paddingLeft: listWidth + LIST_GAP_PX }}
    >
      <section
        aria-label={t('comfy.connect.startLabel')}
        className="m-auto grid w-full max-w-3xl min-w-[13rem]
          grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] gap-3"
      >
        <StartCard
          icon={<FilePlus className="size-5" aria-hidden />}
          title={t('comfy.connect.empty')}
          description={t('comfy.connect.emptyDescription')}
          onClick={onOpenEmpty}
        />
        <StartCard
          icon={<FileUp className="size-5" aria-hidden />}
          title={t('comfy.connect.fromFile')}
          description={t('comfy.connect.fromFileDescription')}
          onClick={onOpenFile}
        />
        <StartCard
          icon={<LayoutTemplate className="size-5" aria-hidden />}
          title={t('comfy.connect.fromTemplate')}
          description={t('comfy.connect.fromTemplateDescription')}
          onClick={guardPress('workflow-template-dialog', onOpenTemplate)}
        />
        {builtins.map((template) => {
          const Icon = BUILTIN_ICONS[template.name] ?? WandSparkles;
          return (
            <StartCard
              key={template.name}
              icon={<Icon className="size-5" aria-hidden />}
              title={template.title}
              description={template.description}
              footer={<BuiltinRequirements template={template} />}
              tour={tourStartCard(template.name)}
              onClick={guardPress(`workflow-template-${template.name}`, () =>
                onOpenBuiltin(template),
              )}
            />
          );
        })}
        <TourCard />
      </section>
    </div>
  );
}

function TourCard(): React.ReactElement {
  const [asking, setAsking] = useState(false);
  const title = t('comfy.tour.sdxlUpscale.card.title');
  const onConfirm = (): void => {
    setAsking(false);
    useTourStore.getState().start(SDXL_UPSCALE_TOUR);
  };
  return (
    <>
      <StartCard
        icon={<Route className="size-5" aria-hidden />}
        title={title}
        description={t('comfy.tour.sdxlUpscale.card.description')}
        onClick={() => setAsking(true)}
      />
      <ConfirmDialog
        open={asking}
        title={t('tour.label')}
        description={t('tour.startNotice', { name: title })}
        confirmLabel={t('common.ok')}
        onConfirm={onConfirm}
        onCancel={() => setAsking(false)}
      />
    </>
  );
}

function StartCard({
  icon,
  title,
  description,
  footer,
  tour,
  onClick,
}: {
  readonly icon: React.ReactNode;
  readonly title: string;
  readonly description: string;
  readonly footer?: React.ReactNode;
  readonly tour?: string;
  readonly onClick: () => void;
}): React.ReactElement {
  return (
    <button type="button" className={CARD} data-tour={tour} onClick={onClick}>
      <span className="flex items-start gap-2 text-sm font-medium">
        <span className="mt-[2px] flex shrink-0">{icon}</span>
        <span>{title}</span>
      </span>
      <span className="text-muted-foreground text-xs leading-relaxed">{description}</span>
      {footer}
    </button>
  );
}
