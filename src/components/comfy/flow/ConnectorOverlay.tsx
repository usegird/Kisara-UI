import { cva } from 'class-variance-authority';
import { CirclePlus } from 'lucide-react';
import { memo, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';

import { AnchorContext } from '@/components/comfy/flow/anchor-context';
import {
  buildConnectors,
  insertPoint,
  pathOf,
  type AlignColumn,
  type Connector,
  type ConnectorKind,
  type InsertPoint,
  type InsertTarget,
} from '@/components/comfy/flow/connector-geometry';
import { hasArrow, markerId, strokeOf } from '@/components/comfy/flow/connector-stroke';
import { ConnectorDefs } from '@/components/comfy/flow/ConnectorDefs';
import {
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuRoot,
  ContextMenuTrigger,
} from '@/components/ui/context-menu';
import { RenderProbe } from '@/components/ui/render-probe';
import type { AppInputGroup } from '@/graph/app-input-order';
import type { DisplayGraph } from '@/graph/subgraph-display';
import type { LinkId } from '@/graph/types';
import type { VariableBox } from '@/graph/variables';
import { selectAllRects, useAnchorRects } from '@/hooks/ui/use-anchor-registry';
import { t } from '@/i18n';
import { useGraphStore } from '@/store/use-graph-store';
import { useSettingsStore } from '@/store/use-settings-store';

const ACTIVE_STROKE_WIDTH = 3;

const SELECTED_STROKE_WIDTH = 7;

const LINE_ATTR = 'data-connector-line';

const IDLE_STROKE_OPACITY = 0.7;

const HIT_AREA_WIDTH = 20;

const STROKE_WIDTH: Record<ConnectorKind, number> = {
  direct: 1.2,
  'to-variable': 0.6,
  'to-card': 1.5,
  app: 1,
};

const INSERT_SIZE = 16;
const LEAVE_DELAY = 200;

const hitArea = cva('pointer-events-auto', {
  variants: { clickable: { true: 'cursor-pointer', false: '' } },
});

const NO_GROUPS: readonly AppInputGroup[] = [];
const NO_PROXY_ROWS: DisplayGraph['proxyRows'] = new Map();

export interface ConnectorOverlayProps {
  readonly boxes: readonly VariableBox[];
  readonly appGroups?: readonly AppInputGroup[] | undefined;
  readonly proxyRows?: DisplayGraph['proxyRows'] | undefined;
  readonly onAlign?:
    ((column: AlignColumn, other: number, card: number, at: number) => void) | undefined;
  readonly onInsert?: ((target: InsertTarget) => void) | undefined;
  readonly onDisconnect?: ((linkIds: readonly LinkId[]) => void) | undefined;
}

function ConnectorOverlayContent({
  boxes,
  appGroups = NO_GROUPS,
  proxyRows = NO_PROXY_ROWS,
  onAlign,
  onInsert,
  onDisconnect,
}: ConnectorOverlayProps): React.ReactElement | null {
  const anchors = useContext(AnchorContext);
  const rects = useAnchorRects(anchors, selectAllRects);
  const [hovered, setHovered] = useState<string | null>(null);
  const [menuFor, setMenuFor] = useState<InsertTarget | null>(null);
  const hasMenu = onInsert !== undefined || onDisconnect !== undefined;
  const leaving = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hover = useCallback((id: string | null) => {
    if (leaving.current !== null) clearTimeout(leaving.current);
    leaving.current = null;
    if (id !== null) {
      setHovered(id);
      return;
    }
    leaving.current = setTimeout(() => setHovered(null), LEAVE_DELAY);
  }, []);
  useEffect(
    () => () => {
      if (leaving.current !== null) clearTimeout(leaving.current);
    },
    [],
  );
  const clipId = `kisara-clip-${useId().replace(/[^A-Za-z0-9_-]/g, '')}`;

  const showPassed = useSettingsStore((state) => state.showPassedLines);
  const selectedLinkId = useSelectedLink();

  const connectors = useMemo(
    () => (anchors ? buildConnectors(rects, { boxes, appGroups, proxyRows }, { showPassed }) : []),
    [anchors, rects, boxes, appGroups, proxyRows, showPassed],
  );

  if (connectors.length === 0) return null;

  const insertAt = onInsert ? insertPoint(connectors, hovered) : null;

  const onLineContextMenu = (connector: Connector, event: React.MouseEvent): void => {
    if (!hasMenu || connector.insert === undefined) {
      event.stopPropagation();
      return;
    }
    setMenuFor(connector.insert);
  };
  const onLineClick = (connector: Connector, event: React.MouseEvent): void => {
    const linkId = singleLinkOf(connector);
    if (connector.kind === 'direct' && linkId !== null && onDisconnect !== undefined) {
      const { selectLink } = useGraphStore.getState();
      selectLink(selectedLinkId === linkId ? null : linkId);
      return;
    }
    const align = connector.align;
    const at = anchors?.localPoint(event.clientX, event.clientY);
    if (!align || !at || !onAlign) return;

    onAlign(align.column, align.other, align.card, at.y);
  };
  const onInsertPick = (target: InsertTarget): void => {
    hover(null);
    onInsert?.(target);
  };

  return (
    <ContextMenuRoot>
      <ContextMenuTrigger className="pointer-events-none absolute inset-0">
        <svg
          aria-hidden
          className="pointer-events-none absolute inset-0 size-full overflow-visible"
        >
          <ConnectorDefs connectors={connectors} clipId={clipId} />
          {connectors.map((connector, index) => {
            const path = pathOf(connector);
            const active = hovered === connector.id;
            const selected = selectedLinkId !== null && singleLinkOf(connector) === selectedLinkId;

            return (
              <g
                key={connector.id}
                clipPath={connector.clip ? `url(#${clipId}-${String(index)})` : undefined}
              >
                <g
                  clipPath={connector.under ? `url(#${clipId}-under-${String(index)})` : undefined}
                >
                  {selected ? (
                    <path
                      d={path}
                      fill="none"
                      stroke="var(--color-ring)"
                      strokeWidth={SELECTED_STROKE_WIDTH}
                      strokeLinecap="round"
                      data-selected-line
                    />
                  ) : null}
                  <path
                    {...{ [LINE_ATTR]: '' }}
                    d={path}
                    fill="none"
                    stroke="transparent"
                    strokeWidth={HIT_AREA_WIDTH}
                    className={hitArea({ clickable: onAlign !== undefined })}
                    onMouseEnter={() => hover(connector.id)}
                    onMouseLeave={() => hover(null)}
                    onContextMenu={(event) => onLineContextMenu(connector, event)}
                    onClick={(event) => onLineClick(connector, event)}
                  >
                    <title>{connector.label}</title>
                  </path>
                  <path
                    d={path}
                    fill="none"
                    stroke={strokeOf(connector.type)}
                    strokeWidth={active ? ACTIVE_STROKE_WIDTH : STROKE_WIDTH[connector.kind]}
                    strokeDasharray={connector.kind === 'to-variable' ? '4 3' : undefined}
                    strokeOpacity={active ? 1 : IDLE_STROKE_OPACITY}
                    markerEnd={
                      hasArrow(connector.kind) ? `url(#${markerId(connector.type)})` : undefined
                    }
                  />
                </g>
              </g>
            );
          })}
        </svg>
      </ContextMenuTrigger>
      {menuFor === null ? null : (
        <LineMenu
          target={menuFor}
          onInsert={onInsertPick}
          canInsert={onInsert !== undefined}
          onDisconnect={onDisconnect}
        />
      )}
      {insertAt ? <LineInsertButton at={insertAt} onHover={hover} onInsert={onInsertPick} /> : null}
    </ContextMenuRoot>
  );
}

function singleLinkOf({ kind, insert }: Connector): LinkId | null {
  if (kind === 'to-variable' || insert?.linkIds.length !== 1) return null;
  return insert.linkIds[0] ?? null;
}

function useSelectedLink(): LinkId | null {
  const selectedLinkId = useGraphStore((state) => state.selectedLinkId);
  useEffect(() => {
    if (selectedLinkId === null) return undefined;
    const onPointerDown = ({ target }: PointerEvent): void => {
      if (target instanceof Element && target.closest(`[${LINE_ATTR}]`) !== null) return;
      useGraphStore.getState().selectLink(null);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [selectedLinkId]);
  return selectedLinkId;
}

interface LineMenuProps {
  readonly target: InsertTarget;
  readonly canInsert: boolean;
  readonly onInsert: (target: InsertTarget) => void;
  readonly onDisconnect: ((linkIds: readonly LinkId[]) => void) | undefined;
}

function LineMenu({
  target,
  canInsert,
  onInsert,
  onDisconnect,
}: LineMenuProps): React.ReactElement {
  const count = target.linkIds.length;
  return (
    <ContextMenuContent label={t('flow.connector.menu')}>
      <ContextMenuItem disabled={!canInsert} onClick={() => onInsert(target)}>
        {t('flow.connector.menuInsert')}
      </ContextMenuItem>
      <ContextMenuItem
        disabled={onDisconnect === undefined}
        onClick={() => onDisconnect?.(target.linkIds)}
      >
        {count > 1
          ? t('flow.connector.menuDisconnectAll', { count })
          : t('flow.connector.menuDisconnect')}
      </ContextMenuItem>
    </ContextMenuContent>
  );
}

interface LineInsertButtonProps {
  readonly at: InsertPoint;
  readonly onHover: (id: string | null) => void;
  readonly onInsert: (target: InsertTarget) => void;
}

function LineInsertButton({ at, onHover, onInsert }: LineInsertButtonProps): React.ReactElement {
  return (
    <button
      type="button"
      className="bg-background absolute z-20 rounded-full opacity-80 hover:opacity-100
        in-data-dragging:pointer-events-none"
      style={{
        left: at.mid.x - INSERT_SIZE / 2,
        top: at.mid.y - INSERT_SIZE / 2,
        width: INSERT_SIZE,
        height: INSERT_SIZE,
        color: strokeOf(at.insert.type),
      }}
      aria-label={t('flow.connector.insertLabel', { name: at.connector.label })}
      title={t('flow.connector.insertTitle')}
      onMouseEnter={() => onHover(at.connector.id)}
      onMouseLeave={() => onHover(null)}
      onClick={() => onInsert(at.insert)}
    >
      <CirclePlus className="size-4" aria-hidden />
    </button>
  );
}

export const ConnectorOverlay = memo(function ConnectorOverlay(
  props: ConnectorOverlayProps,
): React.ReactElement | null {
  return (
    <RenderProbe id="ConnectorOverlay">
      <ConnectorOverlayContent {...props} />
    </RenderProbe>
  );
});
