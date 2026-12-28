import { cva } from 'class-variance-authority';

import { Box } from '@/components/comfy/flow/VariableBoxItem';
import { BrokenNotice, ErrorBoundary } from '@/components/ui/error-boundary';
import type { NodeId } from '@/graph/types';
import { groupHeight, VARIABLE_PANEL_METRICS } from '@/graph/variable-panel-metrics';
import type { VariableGroup } from '@/graph/variables';
import { t } from '@/i18n';

const { BOX_GAP, BOX_HEIGHT, GROUP_PADDING, LABEL_HEIGHT, LEFT_GUTTER, FRAME_SIDE_PADDING } =
  VARIABLE_PANEL_METRICS;

const UNIT_BACKGROUND = 'color-mix(in oklab, var(--color-band) 60%, var(--color-background))';

const groupTitle = cva('', {
  variants: {
    part: { index: 'shrink-0 font-semibold tabular-nums', label: 'truncate' },
    disabled: { true: 'line-through', false: '' },
  },
});

interface VariableGroupItemProps {
  readonly group: VariableGroup;
  readonly top: number;
  readonly onReveal: ((id: NodeId) => void) | undefined;
  readonly onAddAfter: ((id: NodeId, slot: number, type: string) => void) | undefined;
}

export function VariableGroupItem({
  group,
  top,
  onReveal,
  onAddAfter,
}: VariableGroupItemProps): React.ReactElement {
  const label = t('flow.variables.group', { name: group.label });
  const place = {
    left: LEFT_GUTTER,
    right: FRAME_SIDE_PADDING,
    top,
    height: groupHeight(group.boxes.length),
  };
  return (
    <ErrorBoundary
      label={label}
      resetKey={group}
      fallback={(error, retry) => (
        <div data-flow-item className="absolute overflow-hidden" style={place}>
          <BrokenNotice label={label} error={error} onRetry={retry} />
        </div>
      )}
    >
      <div
        data-flow-item
        className="absolute rounded-md"
        style={{ backgroundColor: UNIT_BACKGROUND, ...place, padding: GROUP_PADDING }}
      >
        <div
          className="text-muted-foreground flex cursor-default items-center gap-1 px-1
                  text-3xs leading-none select-none"
          style={{ height: LABEL_HEIGHT }}
          title={onReveal ? t('flow.variables.revealTitle', { name: group.label }) : group.label}
          onDoubleClick={onReveal ? () => onReveal(group.nodeId) : undefined}
        >
          {group.index !== null ? (
            <span className={groupTitle({ disabled: group.disabled, part: 'index' })}>
              {group.index}
            </span>
          ) : null}
          <span className={groupTitle({ disabled: group.disabled, part: 'label' })}>
            {group.label}
          </span>
        </div>

        {group.boxes.map((box, index) => (
          <Box
            key={box.key}
            box={box}
            index={group.index}
            top={LABEL_HEIGHT + GROUP_PADDING + index * (BOX_HEIGHT + BOX_GAP)}
            onAddAfter={onAddAfter}
          />
        ))}
      </div>
    </ErrorBoundary>
  );
}
