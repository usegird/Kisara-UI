import { cva } from 'class-variance-authority';

import { CardHeader } from '@/components/llm/prompt/CardHeader';
import { cardRow } from '@/components/llm/prompt/prompt-card-style';
import { EnabledToggle, LockMark } from '@/components/llm/prompt/PromptItemCard';
import { switchHeaderOf, type RowSwitch } from '@/components/llm/prompt/row-switch';
import { field } from '@/components/ui/field';
import { t } from '@/i18n';
import type { ActiveWorkflowTool } from '@/store/use-workflow-tools-store';

const workflowName = cva('min-w-0 flex-1 truncate', {
  variants: { on: { true: '', false: 'text-muted-foreground line-through' } },
});

const GUIDE_FIELD = `${field({ size: 'xs' })} field-sizing-content max-h-60 min-h-16 w-full resize-y`;

export interface ToolsPromptCardProps {
  readonly tools: readonly ActiveWorkflowTool[];
  readonly tokens: number;
  readonly toolTokens: ReadonlyMap<string, number>;
  readonly open: boolean;
  readonly onToggle: () => void;
  readonly rowSwitch?: RowSwitch | undefined;
  readonly workflowSwitchOf?: ((toolName: string) => RowSwitch) | undefined;
  readonly guide: string;
  readonly onGuideChange: (text: string) => void;
}

export function ToolsPromptCard({
  tools,
  tokens,
  toolTokens,
  open,
  onToggle,
  rowSwitch,
  workflowSwitchOf,
  guide,
  onGuideChange,
}: ToolsPromptCardProps): React.ReactElement {
  const empty = tools.length === 0;
  return (
    <div
      className={cardRow({
        enabled: !empty && rowSwitch?.on !== false,
        dragging: false,
        locked: true,
        joinUp: true,
      })}
    >
      <CardHeader
        label={t('llm.extension.comfy.title')}
        position={null}
        tokens={empty || rowSwitch?.on === false ? undefined : tokens}
        summary={
          empty
            ? ''
            : t('llm.prompt.auxTools.enabled', {
                on: String(
                  tools.filter((item) => workflowSwitchOf?.(item.tool.name).on !== false).length,
                ),
                all: String(tools.length),
              })
        }
        keepSummary
        open={open}
        onToggle={onToggle}
        {...switchHeaderOf(t('llm.extension.comfy.title'), rowSwitch)}
        grip={<LockMark />}
      />
      {open && !empty ? (
        <ul className="flex flex-col gap-0.5 pt-1 pl-1">
          {tools.map((item) => {
            const itemSwitch = workflowSwitchOf?.(item.tool.name);
            const on = itemSwitch?.on !== false;
            return (
              <li key={item.tool.name} className="flex items-center gap-2">
                <span
                  className={workflowName({ on })}
                  title={JSON.stringify(item.definition, null, 2)}
                >
                  - {item.tool.name}
                </span>
                <span className="text-muted-foreground shrink-0 tabular-nums">
                  {on ? toolTokens.get(item.tool.name) : null}
                </span>
                {itemSwitch === undefined ? null : (
                  <EnabledToggle
                    label={item.tool.name}
                    enabled={on}
                    onToggle={itemSwitch.onToggle}
                  />
                )}
              </li>
            );
          })}
        </ul>
      ) : null}
      {open ? (
        <label className="flex flex-col gap-1 pt-1.5 pl-1">
          {t('llm.prompt.workflowGuide.label')}
          <textarea
            className={GUIDE_FIELD}
            value={guide}
            placeholder={t('llm.prompt.workflowGuide.placeholder')}
            onChange={(event) => onGuideChange(event.target.value)}
          />
        </label>
      ) : null}
    </div>
  );
}
