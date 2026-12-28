import { Tabs } from '@base-ui/react/tabs';
import {
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import {
  horizontalListSortingStrategy,
  rectSortingStrategy,
  SortableContext,
} from '@dnd-kit/sortable';
import { cva } from 'class-variance-authority';
import { Activity } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { dragRangeOf, withinTabs, type DragRange } from '@/components/app/tab-drag-range';
import { revealTab } from '@/components/app/tab-reveal';
import {
  AddTabButton,
  KindMenu,
  type TabAdder,
  type TabKindChoice,
} from '@/components/app/TabAddControls';
import { TabItem } from '@/components/app/TabItem';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { DragContext } from '@/components/ui/drag-context';
import { usePaintFirstSelect } from '@/hooks/shell/use-paint-first-select';
import { t } from '@/i18n';
import { traceVerbose } from '@/lib/trace';
import { useDiagnosticsDialogStore } from '@/store/use-diagnostics-dialog-store';
import { useSettingsStore } from '@/store/use-settings-store';
import { useTabsStore, type Tab, type TabLabel } from '@/store/use-tabs-store';

const POINTER_OPTIONS = { activationConstraint: { distance: 5 } };

type SplitAdder = Extract<TabAdder, { readonly mode: 'split' }>;

export interface TabBarProps {
  readonly useTabLabel: (id: string) => TabLabel;
  readonly onRename: (name: string) => void;
  readonly menu?: React.ReactNode;
  readonly moveMenu?: React.ReactNode;
  readonly adder?: TabAdder | undefined;
  readonly closeMenu?: ((tab: Tab) => React.ReactNode) | undefined;
}

const bar = cva('flex items-start', {
  variants: { wrap: { false: 'h-[38px]', true: 'pb-1' } },
});
const strip = cva('flex min-w-0 items-start gap-0.5 pt-1', {
  variants: {
    lead: { false: 'pl-2', true: '' },
    wrap: {
      false: 'h-[38px] overflow-x-auto overflow-y-hidden',
      true: 'flex-wrap',
    },
  },
});

function VerboseTraceBadge(): React.ReactElement | null {
  const verbose = useSettingsStore((state) => traceVerbose(state.traceLevels));
  const openDiagnostics = useDiagnosticsDialogStore((state) => state.open);
  if (!verbose) return null;
  return (
    <div className="ml-auto flex shrink-0 items-center pt-1.5 pr-2">
      <button
        type="button"
        className="border-warning/60 text-foreground hover:bg-muted inline-flex items-center gap-1
          rounded-full border px-2 py-0.5 text-xs"
        onClick={openDiagnostics}
      >
        <Activity className="size-3" aria-hidden />
        {t('settings.diagnostics.verbose')}
      </button>
    </div>
  );
}

export function TabBar({
  useTabLabel,
  onRename,
  menu,
  moveMenu,
  adder,
  closeMenu,
}: TabBarProps): React.ReactElement {
  const tabs = useTabsStore((state) => state.tabs);
  const { shownId: activeId, request: selectTab } = usePaintFirstSelect();
  const closeTab = useTabsStore((state) => state.closeTab);
  const wrap = useSettingsStore((state) => state.tabsWrap);
  const moveTab = useTabsStore((state) => state.moveTab);
  const sensors = useSensors(useSensor(PointerSensor, POINTER_OPTIONS));

  const [renaming, setRenaming] = useState(false);
  const [range, setRange] = useState<DragRange | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const split = adder?.mode === 'split' ? adder : null;
  const leadCount = split === null ? 0 : tabs.filter(split.isLead).length;
  const tailChoice = tailChoiceOf(split, tabs.length, leadCount);
  const tailInStrip = wrap && tailChoice !== null;
  const [closing, setClosing] = useState<{ id: string; message: string } | null>(null);

  const activeIndex = tabs.findIndex((tab) => tab.id === activeId);
  useEffect(() => {
    if (!wrap) revealTab(scroller.current, list.current, activeIndex);
  }, [wrap, activeIndex, tabs.length]);

  const requestClose = (id: string, confirm: string | null): void => {
    if (confirm !== null) setClosing({ id, message: confirm });
    else closeTab(id);
  };

  return (
    <Tabs.Root
      value={activeId}
      onValueChange={(value) => {
        setRenaming(false);
        selectTab(String(value));
      }}
    >
      <div className={bar({ wrap })}>
        {split === null ? null : <LeadAdd split={split} empty={leadCount === 0} />}
        <DragContext
          sensors={sensors}
          collisionDetection={closestCenter}
          modifiers={wrap ? [] : [withinTabs(range)]}
          onDragStart={(event: DragStartEvent) =>
            setRange(
              dragRangeOf(
                list.current,
                scroller.current,
                tabs.findIndex((tab) => tab.id === event.active.id),
              ),
            )
          }
          onDragCancel={() => setRange(null)}
          onDragEnd={(event: DragEndEvent) => {
            setRange(null);
            const over = event.over;
            if (over === null) return;
            moveTab(
              String(event.active.id),
              tabs.findIndex((tab) => tab.id === over.id),
            );
          }}
        >
          <div ref={scroller} className={strip({ wrap, lead: split !== null })}>
            <Tabs.List ref={list} className="contents" aria-label={t('app.tabs.list')}>
              <SortableContext
                items={tabs.map((tab) => tab.id)}
                strategy={wrap ? rectSortingStrategy : horizontalListSortingStrategy}
              >
                {tabs.map((tab, index) => (
                  <TabItem
                    key={tab.id}
                    id={tab.id}
                    active={tab.id === activeId}
                    renaming={renaming}
                    useTabLabel={useTabLabel}
                    menu={menu}
                    moveMenu={moveMenu}
                    closeMenu={closeMenu?.(tab)}
                    onRename={onRename}
                    onStartRename={() => setRenaming(true)}
                    onEndRename={() => setRenaming(false)}
                    onRequestClose={requestClose}
                    index={index}
                    count={tabs.length}
                    afterDivider={split !== null && index >= leadCount}
                    onMove={moveTab}
                  />
                ))}
              </SortableContext>
            </Tabs.List>
            {leadCount > 0 && leadCount < tabs.length ? <KindDivider /> : null}
            {tailInStrip ? (
              <div className="order-2 -ml-0.5 flex">
                <AddTabButton choice={tailChoice} />
              </div>
            ) : null}
          </div>
        </DragContext>

        {adder === undefined || tailInStrip ? null : (
          <AdderArea adder={adder} tailChoice={tailChoice} />
        )}

        <VerboseTraceBadge />
      </div>

      <ConfirmDialog
        open={closing !== null}
        title={t('common.unsaved.title')}
        description={closing?.message ?? ''}
        confirmLabel={t('common.ok')}
        onConfirm={() => {
          if (closing !== null) closeTab(closing.id);
          setClosing(null);
        }}
        onCancel={() => setClosing(null)}
      />
    </Tabs.Root>
  );
}

function LeadAdd({
  split,
  empty,
}: {
  readonly split: SplitAdder;
  readonly empty: boolean;
}): React.ReactElement {
  return (
    <div className="shrink-0 pt-1 pl-2">
      <AddTabButton choice={empty ? split.lead : { ...split.lead, text: undefined }} plusFirst />
    </div>
  );
}

function KindDivider(): React.ReactElement {
  return (
    <span
      className="bg-muted-foreground/40 order-1 mx-1 my-1.5 h-4 w-px shrink-0"
      data-tab-divider
      aria-hidden
    />
  );
}

function AdderArea({
  adder,
  tailChoice,
}: {
  readonly adder: TabAdder;
  readonly tailChoice: TabKindChoice | null;
}): React.ReactElement {
  return (
    <div className="flex shrink-0 items-center gap-0.5 pt-1 pr-2">
      {adder.mode === 'menu' || tailChoice === null ? (
        <KindMenu choices={adder.mode === 'menu' ? adder.choices : []} />
      ) : (
        <AddTabButton choice={tailChoice} />
      )}
    </div>
  );
}

function tailChoiceOf(
  split: SplitAdder | null,
  tabCount: number,
  leadCount: number,
): TabKindChoice | null {
  if (split === null) return null;
  return tabCount > leadCount ? { ...split.tail, text: undefined } : split.tail;
}
