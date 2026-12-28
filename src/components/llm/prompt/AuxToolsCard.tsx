import { cva } from 'class-variance-authority';

import type { PromptRow } from '@/chat/prompt-rows';
import { CardHeader } from '@/components/llm/prompt/CardHeader';
import { cardRow } from '@/components/llm/prompt/prompt-card-style';
import { EnabledToggle, LockMark } from '@/components/llm/prompt/PromptItemCard';
import type { RowSwitch } from '@/components/llm/prompt/row-switch';
import type { AuxFeature } from '@/components/llm/side-panel/aux-tools';
import { t } from '@/i18n';

const featureName = cva('min-w-0 flex-1 truncate', {
  variants: { on: { true: '', false: 'text-muted-foreground line-through' } },
});

export interface AuxToolsCardProps {
  readonly features: readonly AuxFeature[];
  readonly open: boolean;
  readonly onToggle: () => void;
  readonly rowSwitchOf?: ((row: PromptRow) => RowSwitch) | undefined;
}

export function AuxToolsCard({
  features,
  open,
  onToggle,
  rowSwitchOf,
}: AuxToolsCardProps): React.ReactElement {
  const isOn = (feature: AuxFeature): boolean => rowSwitchOf?.(feature.row).on !== false;
  const sent = features.filter(isOn);
  const tokens = sent.reduce((sum, feature) => sum + feature.tokens, 0);
  return (
    <div className={cardRow({ enabled: true, dragging: false, locked: true, joinUp: true })}>
      <CardHeader
        label={t('llm.prompt.auxTools.title')}
        position={null}
        tokens={tokens}
        summary={t('llm.prompt.auxTools.enabled', {
          on: String(sent.length),
          all: String(features.length),
        })}
        keepSummary
        open={open}
        onToggle={onToggle}
        grip={<LockMark />}
      />
      {open ? (
        <ul className="flex flex-col gap-0.5 pt-1 pl-1">
          {features.map((feature) => {
            const rowSwitch = rowSwitchOf?.(feature.row);
            const on = rowSwitch?.on !== false;
            return (
              <li key={feature.row} className="flex flex-wrap items-center gap-x-2">
                <span className={featureName({ on })}>- {feature.label}</span>
                <span className="text-muted-foreground shrink-0 tabular-nums">
                  {on ? feature.tokens : null}
                </span>
                {rowSwitch === undefined ? null : (
                  <EnabledToggle label={feature.label} enabled={on} onToggle={rowSwitch.onToggle} />
                )}
                {feature.parts === undefined ? null : (
                  <ul className="flex w-full flex-col gap-0.5 pl-4">
                    {feature.parts.map((part) => (
                      <li key={part.name} className="flex items-center gap-2">
                        <span className={featureName({ on })}>- {part.name}</span>
                        <span className="text-muted-foreground shrink-0 pr-8 tabular-nums">
                          {on ? part.tokens : null}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
