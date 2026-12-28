import { Tabs } from '@base-ui/react/tabs';
import { cva } from 'class-variance-authority';

import type { SideColumnKit } from '@/components/ui/side-column-kit';
import { SideColumnToggleButton } from '@/components/ui/side-column-toggle';
import { sideTabLabel } from '@/components/ui/side-tab-label';
import { cn } from '@/lib/utils';
import type { SidePanelDock } from '@/store/use-settings-store';

const tabsRoot = cva('min-h-0 flex-1', {
  variants: {
    dock: { right: 'flex-col', bottom: 'flex-row' },
    rows: { subgrid: 'row-span-2 grid grid-rows-subgrid', own: 'flex' },
  },
});

const tabList = cva('flex', {
  variants: {
    dock: {
      right: 'shrink-0 items-center gap-0.5',
      bottom: 'shrink-0 flex-col gap-0.5',
    },
    rows: { subgrid: 'min-w-max self-start', own: '', inline: '' },
  },
  compoundVariants: [
    { dock: 'right', rows: 'own', className: 'min-w-0 pb-2' },
    { dock: 'bottom', rows: ['subgrid', 'own'], className: 'min-w-[4.5rem] pr-2' },
  ],
});

const panelArea = cva(
  'bg-pane relative flex min-h-0 min-w-0 flex-1 flex-col rounded-md [contain:inline-size]',
  { variants: { rows: { subgrid: 'mt-2', own: '' } } },
);
const BOTTOM_PIN = 'absolute top-1 right-1 flex';
const BOTTOM_DOCK = 'absolute right-1 bottom-1 flex';
const RIGHT_ICON = `bg-background absolute bottom-1 flex rounded
  bg-[linear-gradient(var(--pane),var(--pane))]`;
const RIGHT_PIN = `${RIGHT_ICON} left-1`;
const RIGHT_DOCK = `${RIGHT_ICON} right-1`;

const panelBody = cva('min-h-0 min-w-0 overflow-y-auto p-2', {
  variants: {
    active: { true: 'flex-1', false: 'hidden' },
    dock: { right: 'pb-10', bottom: 'pr-16 pl-5' },
  },
});

export interface SideColumnTabsProps {
  readonly kit: SideColumnKit;
  readonly dock: SidePanelDock;
  readonly rows: 'subgrid' | 'own';
  readonly pin: React.ReactNode;
  readonly dockToggle: React.ReactNode;
  readonly attachPanel?: ((element: HTMLElement | null) => void) | undefined;
  readonly attachTabs?: ((element: HTMLElement | null) => void) | undefined;
}

export function SideColumnTabs({
  dock,
  rows,
  kit,
  pin,
  dockToggle,
  attachPanel,
  attachTabs,
}: SideColumnTabsProps): React.ReactElement {
  const covered = dock === 'right' && kit.toggle?.pressed === true;
  const tabs = (
    <Tabs.List
      ref={attachTabs}
      className={tabList({ dock, rows: kit.toggle === undefined ? rows : 'inline' })}
      aria-label={kit.label}
    >
      {kit.sections.map((section) => (
        <Tabs.Tab
          key={section.value}
          value={section.value}
          onClick={kit.onTabPress}
          className={cn(
            sideTabLabel({
              active: kit.selected === section.value && !covered,
              alert: section.alert ?? 'none',
            }),
          )}
        >
          {section.label}
          {kit.renderTabExtra?.(section.value)}
        </Tabs.Tab>
      ))}
    </Tabs.List>
  );
  const list =
    kit.toggle === undefined ? (
      tabs
    ) : (
      <div className={tabList({ dock, rows })}>
        {tabs}
        <SideColumnToggleButton
          toggle={kit.toggle}
          dock={dock}
          anchor="tabsToggle"
          className={dock === 'bottom' ? 'mt-auto' : undefined}
        />
      </div>
    );
  return (
    <Tabs.Root
      value={kit.selected}
      onValueChange={(value) => {
        const next = kit.sections.find((section) => section.value === value);
        if (next) kit.onSelect(next.value);
      }}
      orientation={dock === 'bottom' ? 'vertical' : 'horizontal'}
      className={tabsRoot({ dock, rows })}
    >
      {list}

      <div ref={attachPanel} className={panelArea({ rows })}>
        {kit.sections.map((section) => (
          <Tabs.Panel
            key={section.value}
            value={section.value}
            className={panelBody({ active: kit.selected === section.value, dock })}
          >
            {kit.selected !== section.value
              ? null
              : kit.renderContent(section.value, dock === 'bottom')}
          </Tabs.Panel>
        ))}
        {dock === 'right' ? (
          <>
            {pin === null ? null : <div className={RIGHT_PIN}>{pin}</div>}
            {dockToggle === null ? null : <div className={RIGHT_DOCK}>{dockToggle}</div>}
          </>
        ) : (
          <>
            <div className={BOTTOM_PIN}>{pin}</div>
            {dockToggle === null ? null : <div className={BOTTOM_DOCK}>{dockToggle}</div>}
          </>
        )}
      </div>
    </Tabs.Root>
  );
}
