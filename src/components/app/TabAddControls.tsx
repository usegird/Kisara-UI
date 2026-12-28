import { Menu } from '@base-ui/react/menu';
import { cva } from 'class-variance-authority';
import { Plus } from 'lucide-react';

import { MENU_ITEM_CLASS } from '@/components/ui/menu-item';
import { tourTabAdd } from '@/components/ui/tour-anchors';
import { t } from '@/i18n';
import type { Tab } from '@/store/use-tabs-store';

const addButton = cva(
  'text-muted-foreground hover:text-foreground inline-flex h-7 shrink-0 items-center gap-1 rounded text-sm',
  {
    variants: {
      toward: { right: 'pr-0 pl-[10px]', left: 'pr-[10px] pl-0', none: 'px-[5px]' },
    },
  },
);

export interface TabKindChoice {
  readonly key: string;
  readonly label: string;
  readonly text?: string | undefined;
  readonly onAdd: () => void;
}

export type TabAdder =
  | { readonly mode: 'menu'; readonly choices: readonly TabKindChoice[] }
  | {
      readonly mode: 'split';
      readonly lead: TabKindChoice;
      readonly tail: TabKindChoice;
      readonly isLead: (tab: Tab) => boolean;
    };

export function AddTabButton({
  choice,
  plusFirst = false,
}: {
  readonly choice: TabKindChoice;
  readonly plusFirst?: boolean;
}): React.ReactElement {
  const label = t('app.tabs.addKind', { kind: choice.text ?? choice.label });
  return (
    <button
      type="button"
      className={addButton({ toward: towardOf(choice, plusFirst) })}
      aria-label={label}
      title={label}
      data-tour={tourTabAdd(choice.key)}
      onClick={choice.onAdd}
    >
      {plusFirst ? <Plus className="size-3.5" aria-hidden /> : null}
      {choice.text === undefined ? null : (
        <span className={plusFirst ? 'pr-[3px]' : undefined}>{choice.text}</span>
      )}
      {plusFirst ? null : <Plus className="size-3.5" aria-hidden />}
    </button>
  );
}

function towardOf(choice: TabKindChoice, plusFirst: boolean): 'right' | 'left' | 'none' {
  if (plusFirst) return 'right';
  return choice.text === undefined ? 'left' : 'none';
}

export function KindMenu({
  choices,
}: {
  readonly choices: readonly TabKindChoice[];
}): React.ReactElement {
  return (
    <Menu.Root>
      <Menu.Trigger
        className={addButton({ toward: 'left' })}
        aria-label={t('app.tabs.chooseKind')}
        title={t('app.tabs.chooseKind')}
        data-tour={choices.map((choice) => tourTabAdd(choice.key)).join(' ')}
      >
        <Plus className="size-3.5" aria-hidden />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner className="z-50 outline-none" side="bottom" align="start" sideOffset={4}>
          <Menu.Popup
            className="bg-popover text-popover-foreground min-w-36 rounded-md border p-1 text-xs
              shadow-md outline-none"
          >
            {choices.map((choice) => (
              <Menu.Item key={choice.key} className={MENU_ITEM_CLASS} onClick={choice.onAdd}>
                {choice.label}
              </Menu.Item>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
