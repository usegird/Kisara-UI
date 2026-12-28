import { useEffect, useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';

import { taskPaneBandOf } from '@/components/comfy/dialogs/task-pane-band';
import {
  TEMPLATE_INFO_KEY,
  TEMPLATE_INFO_SIZE,
} from '@/components/comfy/dialogs/template-info-layout';
import {
  TemplateCategoryNav,
  TemplateGrid,
  type TemplateListState,
} from '@/components/comfy/dialogs/TemplateGrid';
import { TemplateInfoOverlay } from '@/components/comfy/dialogs/TemplateInfoPane';
import { DecideButton, PaneCloseButton } from '@/components/ui/decide-button';
import { DialogFrame } from '@/components/ui/dialog';
import { dialogControl } from '@/components/ui/dialog-control';
import { DialogToolbar } from '@/components/ui/dialog-toolbar';
import { closesInfo } from '@/components/ui/edge-overlay';
import { useEmbedAnchors } from '@/components/ui/embed-anchors';
import { SearchField } from '@/components/ui/search-field';
import { SidePane, usePaneSize } from '@/components/ui/side-pane';
import { useInfoReveal } from '@/components/ui/use-info-reveal';
import { builtinTemplateSection } from '@/graph/builtin-workflows';
import {
  allTemplates,
  filterTemplates,
  rankTemplates,
  sortTemplates,
  templateCategories,
  type TemplateSection,
  type TemplateSortKey,
  type WorkflowTemplate,
} from '@/graph/template-filter';
import { pickTemplateLocale, TEMPLATE_LOCALES } from '@/graph/template-locales';
import { useTemplateNodeTypes } from '@/hooks/comfy/use-template-node-types';
import { useAnchorRects } from '@/hooks/ui/use-anchor-registry';
import { t, type MessageKey } from '@/i18n';
import type { Point } from '@/lib/point';
import { guardPress } from '@/lib/press-guard';
import { cn } from '@/lib/utils';
import { formatComfyFailure } from '@/queue/comfy-failure-text';
import { comfyPort } from '@/store/ports/comfy-port';
import { useSettingsStore } from '@/store/use-settings-store';

const SORT_LABELS: ReadonlyArray<{ readonly key: TemplateSortKey; readonly label: MessageKey }> = [
  { key: 'default', label: 'comfy.template.sort.default' },
  { key: 'popular', label: 'comfy.template.sort.popular' },
  { key: 'newest', label: 'comfy.template.sort.newest' },
  { key: 'name', label: 'comfy.template.sort.name' },
  { key: 'size', label: 'comfy.template.sort.size' },
];

const CHOICE_CLASS = cn(dialogControl({ kind: 'choice' }), 'py-1');

type Loaded =
  | { readonly kind: 'loading' }
  | {
      readonly kind: 'ready';
      readonly sections: readonly TemplateSection[];
      readonly fellBack: boolean;
    }
  | { readonly kind: 'error'; readonly message: string };

export interface TemplatePickerDialogProps {
  readonly open: boolean;
  readonly baseUrl: string;
  readonly onSelect: (template: WorkflowTemplate) => void;
  readonly onClose: () => void;
}

export function TemplatePickerDialog({
  open,
  baseUrl,
  onSelect,
  onClose,
}: TemplatePickerDialogProps): React.ReactElement {
  const [loaded, setLoaded] = useState<Loaded>({ kind: 'loading' });
  const [category, setCategory] = useState<number | null>(null);
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState<TemplateSortKey>('default');
  const [locale, setLocale] = useState(() =>
    pickTemplateLocale(typeof navigator === 'undefined' ? [] : navigator.languages),
  );
  const [selected, setSelected] = useState<string | null>(null);

  const sideOnRight = useSettingsStore((state) => state.sidePanelDock === 'right');
  const paneBand = useAnchorRects(useEmbedAnchors(), useShallow(taskPaneBandOf));
  const band = sideOnRight ? paneBand : null;

  const infoDock = useSettingsStore((state) => state.dialogPaneDocks[TEMPLATE_INFO_KEY] ?? 'right');
  const infoArea = useRef<HTMLDivElement>(null);
  const infoBox = useRef<HTMLDivElement>(null);
  const infoSizes = {
    right: usePaneSize(`${TEMPLATE_INFO_KEY}:right`, TEMPLATE_INFO_SIZE.right) + 1,
    bottom: usePaneSize(`${TEMPLATE_INFO_KEY}:bottom`, TEMPLATE_INFO_SIZE.bottom) + 1,
  };
  const info = useInfoReveal(infoArea, infoDock, infoSizes[infoDock], false);

  useEffect(() => {
    if (!open) return;

    let alive = true;
    comfyPort()
      .workflows.listTemplates(baseUrl, locale)
      .then(({ sections, fellBack }) => {
        if (alive) setLoaded({ kind: 'ready', sections, fellBack });
      })
      .catch((cause: unknown) => {
        if (!alive) return;
        setLoaded({
          kind: 'error',
          message: formatComfyFailure(cause),
        });
      });

    return () => {
      alive = false;
    };
  }, [open, baseUrl, locale]);

  const sections = useMemo(
    () => [builtinTemplateSection(), ...(loaded.kind === 'ready' ? loaded.sections : [])],
    [loaded],
  );
  const categories = templateCategories(sections);
  const everything = allTemplates(sections);
  const shownCategory = category !== null && category < sections.length ? category : null;
  const visible = rankTemplates(
    sortTemplates(filterTemplates(sections, { category: shownCategory, query }), sortKey),
    query,
  );
  const selectedTemplate = everything.find((entry) => entry.name === selected) ?? null;
  const infoTemplate = info.shown ? selectedTemplate : null;
  const nodeTypes = useTemplateNodeTypes(baseUrl, infoTemplate);

  const clearSelection = (): void => {
    setSelected(null);
    info.hide();
  };
  const select = (template: WorkflowTemplate, point: Point, box: DOMRect): void => {
    if (template.name === selected) {
      clearSelection();
      return;
    }
    setSelected(template.name);
    info.reveal(template.name, point, box);
  };
  const openTemplate = (template: WorkflowTemplate): void =>
    guardPress(`workflow-template-${template.name}`, () => {
      setSelected(template.name);
      onSelect(template);
    })();
  const onDecide = (): void => {
    if (selectedTemplate !== null) openTemplate(selectedTemplate);
  };

  const onKeyDownCapture = (event: React.KeyboardEvent): void => {
    if (event.key !== 'Escape' || selected === null) return;
    clearSelection();
    event.preventDefault();
    event.stopPropagation();
  };
  const onPointerDown = (event: React.PointerEvent): void => {
    if (closesInfo(event.target, infoArea.current, infoBox.current)) info.hide();
  };

  const infoPane =
    infoTemplate === null ? null : (
      <TemplateInfoOverlay
        ref={infoBox}
        template={infoTemplate}
        dock={infoDock}
        baseUrl={baseUrl}
        nodeTypes={nodeTypes}
        onClose={clearSelection}
      />
    );
  const bottomInset = infoTemplate !== null && infoDock === 'bottom' ? infoSizes.bottom : 0;

  return (
    <DialogFrame
      id="template-picker"
      embeddable={false}
      band={band}
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      size="xl"
      title={t('comfy.template.title')}
      subtitle={
        loaded.kind === 'ready' && loaded.fellBack ? (
          <span role="status">{t('comfy.template.fellBack')}</span>
        ) : (
          t('comfy.template.subtitle')
        )
      }
      actions={
        <select
          className={CHOICE_CLASS}
          value={locale}
          aria-label={t('comfy.template.localeLabel')}
          title={t('comfy.template.localeTitle')}
          onChange={(event) => {
            setLoaded({ kind: 'loading' });
            setLocale(event.target.value);
          }}
        >
          {TEMPLATE_LOCALES.map((entry) => (
            <option key={entry.code} value={entry.code}>
              {entry.label}
            </option>
          ))}
        </select>
      }
    >
      <div
        className="relative flex min-h-0 flex-1"
        onKeyDownCapture={onKeyDownCapture}
        onPointerDown={onPointerDown}
      >
        <SidePane
          paneKey="template-picker:left"
          label={t('comfy.template.category')}
          side="left"
          toolbar={
            <DialogToolbar label={t('comfy.template.toolbar')}>
              <DecideButton
                label={t('comfy.template.decide.label')}
                icon="apply"
                title={
                  selectedTemplate === null
                    ? t('comfy.template.decide.nothingSelected')
                    : t('comfy.template.decide.title', { name: selectedTemplate.title })
                }
                disabled={selectedTemplate === null}
                onClick={onDecide}
              />
              <PaneCloseButton label={t('comfy.template.close')} onClick={onClose} />
            </DialogToolbar>
          }
        >
          <TemplateCategoryNav
            categories={categories}
            total={everything.length}
            selected={shownCategory}
            onSelect={setCategory}
          />
        </SidePane>

        <div className="flex min-w-0 flex-1 flex-col">
          <DialogToolbar label={t('comfy.template.filterToolbar')}>
            <SearchField
              autoFocus
              value={query}
              onChange={setQuery}
              label={t('comfy.template.filterLabel')}
              placeholder={t('comfy.template.filterPlaceholder')}
            />
            <select
              className={CHOICE_CLASS}
              value={sortKey}
              aria-label={t('comfy.template.sortLabel')}
              onChange={(event) => {
                const picked = SORT_LABELS.find((entry) => entry.key === event.target.value);
                setSortKey(picked?.key ?? 'default');
              }}
            >
              {SORT_LABELS.map((entry) => (
                <option key={entry.key} value={entry.key}>
                  {t(entry.label)}
                </option>
              ))}
            </select>
          </DialogToolbar>

          <div ref={infoArea} className="relative flex min-h-0 min-w-0 flex-1 flex-col">
            <TemplateGrid
              templates={visible}
              list={listStateOf(loaded)}
              resetKey={[locale, String(shownCategory), query, sortKey].join(' ')}
              baseUrl={baseUrl}
              selected={selected}
              onSelect={select}
              onOpen={openTemplate}
              onClear={clearSelection}
              bottomInset={bottomInset}
            />
            {infoDock === 'right' ? infoPane : null}
          </div>
        </div>
        {infoDock === 'bottom' ? infoPane : null}
      </div>
    </DialogFrame>
  );
}

function listStateOf(loaded: Loaded): TemplateListState {
  if (loaded.kind === 'ready') return { kind: 'ready' };
  return loaded;
}
