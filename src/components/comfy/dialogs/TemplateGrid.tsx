/* eslint-disable react-hooks/refs --
 * useIncrementalList が返すのは ref オブジェクトではなく「コールバック ref と件数」。
 * 描画中に .current を読んではいない（ModelPickerPanes の CardGrid と同じ）。
 */
import { cva } from 'class-variance-authority';
import { LayoutGrid, Loader2 } from 'lucide-react';

import { TemplateCard } from '@/components/comfy/dialogs/TemplateCard';
import { arrowSelect } from '@/components/ui/arrow-select';
import { EMPTY_NOTICE_CLASS } from '@/components/ui/empty-notice';
import type { templateCategories, WorkflowTemplate } from '@/graph/template-filter';
import { useIncrementalList } from '@/hooks/ui/use-incremental-list';
import { t } from '@/i18n';
import type { Point } from '@/lib/point';
import { CARD_LIST_STEP } from '@/store/settings-fields/card-size';

const GRID_PADDING = 12;

const categoryButton = cva(
  'hover:bg-accent flex w-full items-center gap-1.5 rounded px-2 py-1 text-left text-xs',
  { variants: { selected: { true: 'bg-accent', false: '' } } },
);

export type TemplateListState =
  | { readonly kind: 'loading' }
  | { readonly kind: 'ready' }
  | { readonly kind: 'error'; readonly message: string };

export interface TemplateGridProps {
  readonly templates: readonly WorkflowTemplate[];
  readonly list: TemplateListState;
  readonly resetKey: string;
  readonly baseUrl: string;
  readonly selected: string | null;
  readonly onSelect: (template: WorkflowTemplate, point: Point, box: DOMRect) => void;
  readonly onOpen: (template: WorkflowTemplate) => void;
  readonly onClear: () => void;
  readonly bottomInset: number;
}

export interface TemplateCategoryNavProps {
  readonly categories: ReturnType<typeof templateCategories>;
  readonly total: number;
  readonly selected: number | null;
  readonly onSelect: (index: number | null) => void;
}

export function TemplateCategoryNav({
  categories,
  total,
  selected,
  onSelect,
}: TemplateCategoryNavProps): React.ReactElement {
  return (
    <nav aria-label={t('comfy.template.category')} className="min-h-0 flex-1 overflow-y-auto p-1">
      <button
        type="button"
        className={categoryButton({ selected: selected === null })}
        aria-pressed={selected === null}
        onClick={() => onSelect(null)}
      >
        <LayoutGrid className="size-3.5 shrink-0" aria-hidden />
        <span className="truncate">{t('comfy.template.all')}</span>
        <span className="text-muted-foreground ml-auto tabular-nums">{total}</span>
      </button>
      {categories.map((entry) => (
        <button
          key={entry.index}
          type="button"
          className={categoryButton({ selected: selected === entry.index })}
          aria-pressed={selected === entry.index}
          onClick={() => onSelect(entry.index)}
        >
          <span className="truncate pl-5">{entry.title}</span>
          <span className="text-muted-foreground ml-auto tabular-nums">{entry.count}</span>
        </button>
      ))}
    </nav>
  );
}

export function TemplateGrid({
  templates,
  list,
  resetKey,
  baseUrl,
  selected,
  onSelect,
  onOpen,
  onClear,
  bottomInset,
}: TemplateGridProps): React.ReactElement {
  const shown = useIncrementalList(templates.length, CARD_LIST_STEP, resetKey);
  const onGridClick = (event: React.MouseEvent): void => {
    if (event.target instanceof Element && event.target.closest('button') === null) onClear();
  };

  return (
    <div
      className="min-h-0 flex-1 overflow-y-auto p-3"
      style={bottomInset > 0 ? { paddingBottom: bottomInset + GRID_PADDING } : undefined}
      onClick={onGridClick}
    >
      {list.kind === 'error' ? (
        <p className="text-destructive p-4 text-center text-sm" role="alert">
          {t('comfy.template.loadFailed', { message: list.message })}
        </p>
      ) : null}
      {templates.length === 0 ? (
        list.kind === 'ready' ? (
          <p className={EMPTY_NOTICE_CLASS}>{t('comfy.template.empty')}</p>
        ) : null
      ) : (
        <>
          <div
            className="grid grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-2"
            onKeyDown={(event) => arrowSelect(event, 'grid')}
          >
            {templates.slice(0, shown.count).map((template) => (
              <TemplateCard
                key={template.name}
                template={template}
                baseUrl={baseUrl}
                selected={template.name === selected}
                onSelect={onSelect}
                onOpen={onOpen}
              />
            ))}
          </div>
          {shown.done ? null : (
            <p
              ref={shown.sentinelRef}
              className="text-muted-foreground flex items-center justify-center gap-2 py-4 text-xs"
              role="status"
            >
              <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden />
              {t('comfy.template.loadingMore', { shown: shown.count, total: templates.length })}
            </p>
          )}
        </>
      )}
      {list.kind === 'loading' ? (
        <p
          className="text-muted-foreground flex items-center justify-center gap-2 p-8 text-sm"
          role="status"
        >
          <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden />
          {t('comfy.template.loading')}
        </p>
      ) : null}
    </div>
  );
}
