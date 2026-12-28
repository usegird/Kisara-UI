import { type DragMoveEvent } from '@dnd-kit/core';
import { useEffect } from 'react';
import { useShallow } from 'zustand/react/shallow';

import { AnchorContext } from '@/components/comfy/flow/anchor-context';
import { DragEdgeScroll } from '@/components/comfy/flow/DragEdgeScroll';
import { EntranceContext } from '@/components/comfy/flow/entrance-context';
import { canvasFrame, columnRow, flowScroller } from '@/components/comfy/flow/flow-canvas-look';
import {
  boxKey,
  cardStatesOf,
  embedOffset,
  flowColumnWidthsOf,
  openFramesOf,
  registerFlowViewport,
  settingsNodeOf,
  variableBoxesOf,
} from '@/components/comfy/flow/flow-canvas-values';
import { SORT_AUTO_SCROLL, sortableSlot } from '@/components/comfy/flow/flow-dnd';
import { FlowLookContext, type FlowLook } from '@/components/comfy/flow/flow-look-context';
import { FlowCardList } from '@/components/comfy/flow/FlowCardList';
import { AppGap, AppInputColumn, CardColumn } from '@/components/comfy/flow/FlowColumns';
import {
  ConnectorLayer,
  DragCover,
  EmbedHost,
  FlowDragOverlay,
  OpenWorkflowHint,
} from '@/components/comfy/flow/FlowLayers';
import { FlowPopups } from '@/components/comfy/flow/FlowPopups';
import { VariableSide } from '@/components/comfy/flow/FlowVariableColumn';
import { LinkDragContext } from '@/components/comfy/flow/link-drag-context';
import { MissingDefinitionsNotice } from '@/components/comfy/flow/MissingDefinitionsNotice';
import { ProposalLock } from '@/components/comfy/flow/ProposalLock';
import { focusTappedField } from '@/components/comfy/flow/tap-to-edit';
import { useCardActions } from '@/components/comfy/flow/use-card-actions';
import { useCardKeys } from '@/components/comfy/flow/use-card-keys';
import { useEmbedOverlay } from '@/components/comfy/flow/use-embed-overlay';
import { useFlowDnd } from '@/components/comfy/flow/use-flow-dnd';
import { useFlowScrolling } from '@/components/comfy/flow/use-flow-scrolling';
import { useProgressiveDraw } from '@/components/comfy/flow/use-progressive-outline';
import { VariablePanel } from '@/components/comfy/flow/VariablePanel';
import { ZoomButtons } from '@/components/comfy/flow/ZoomButtons';
import { dragAccessibility } from '@/components/ui/drag-announcements';
import { DragContext } from '@/components/ui/drag-context';
import { RenderProbe } from '@/components/ui/render-probe';
import { groupVariableBoxes } from '@/graph/variables';
import { useAppInputColumn } from '@/hooks/flow/use-app-input-column';
import { useCardGroups } from '@/hooks/flow/use-card-groups';
import { useComboOptions } from '@/hooks/flow/use-combo-options';
import { useDisplayGraph } from '@/hooks/flow/use-display-graph';
import { useCardMotion } from '@/hooks/flow/use-flow-motion';
import { useNodeEditing } from '@/hooks/flow/use-node-editing';
import { useNodeViews } from '@/hooks/flow/use-node-views';
import { useShownProposal } from '@/hooks/flow/use-proposal';
import { useSubfolderFixes } from '@/hooks/flow/use-subfolder-fixes';
import { useActiveTabRun } from '@/hooks/run/use-active-tab-run';
import { useRevealRequest } from '@/hooks/run/use-reveal-request';
import { useAnchorRegistry } from '@/hooks/ui/use-anchor-registry';
import { useNarrowScreen } from '@/hooks/ui/use-narrow-screen';
import { useReusedItems } from '@/hooks/ui/use-reused-items';
import { useDefinitionsStore } from '@/store/use-definitions-store';
import { useGraphStore } from '@/store/use-graph-store';
import { useSettingsStore } from '@/store/use-settings-store';

export function FlowCanvas(): React.ReactElement {
  const { workflow, face } = useShownProposal();
  const updateNodeSettings = useGraphStore((state) => state.updateNodeSettings);
  const disconnectLinks = useGraphStore((state) => state.disconnectLinks);
  const display = useDisplayGraph(workflow);
  const shown = display?.workflow ?? null;
  const open = openFramesOf(display);
  const columnWidths = useSettingsStore(useShallow(flowColumnWidthsOf));
  const resizeColumn = useSettingsStore((state) => state.resizeColumn);
  const definitions = useDefinitionsStore((state) => state.definitions);

  const cardStates = useActiveTabRun((run) =>
    cardStatesOf(run.nodeStates, run.error?.node ?? null, open),
  );

  const dnd = useFlowDnd();
  const editing = useNodeEditing();

  const anchors = useAnchorRegistry();
  const remeasure = anchors.remeasure;
  const { onDragMove: hintDrop, preview } = dnd;
  const onDragMove = (event: DragMoveEvent): void => {
    if (sortableSlot(event.active.data.current) === null) remeasure();
    hintDrop(event);
  };
  useEffect(() => remeasure(), [preview, remeasure]);
  const motion = useCardMotion(remeasure);
  const {
    attachFlowScroll,
    attachAppScroll,
    attachCardScroll,
    attachVariableScroll,
    attachRow,
    holdVariables,
    scrollColumns,
    align,
    revealCard,
    revealGroup,
    forwardWheel,
    pan,
    zoom,
    zoomBy,
  } = useFlowScrolling(anchors, dnd.draggingRoot);

  const views = useNodeViews({ proposal: true });
  const drawing = useProgressiveDraw(views, revealCard, dnd.onDragStart);
  useRevealRequest(drawing.revealCard, open);
  const actions = useCardActions(editing.setSearch, motion);
  useCardKeys(actions, face !== null);
  const cardGroups = useCardGroups(shown);

  useEffect(() => remeasure(), [workflow, remeasure]);

  const allViews = useNodeViews({ includeHidden: true, proposal: true });
  useComboOptions(views);
  useSubfolderFixes(views);

  const appInputs = useAppInputColumn(workflow, views, remeasure);

  const boxes = useReusedItems(variableBoxesOf(shown, definitions), boxKey);
  const groups = groupVariableBoxes(allViews, boxes);

  const settingsNode = settingsNodeOf(shown, editing.settingsFor);

  const narrow = useNarrowScreen();
  const { setEmbedHost, overlaid, overlayStyle } = useEmbedOverlay(
    anchors,
    narrow ? 0 : columnWidths.app + embedOffset(zoom.app),
  );
  const look: FlowLook = { compact: narrow };

  if (!workflow) return <OpenWorkflowHint />;

  const onZoomCards = (direction: number): void => zoomBy('cards', direction);
  const attachScroller = (element: HTMLDivElement | null): void => {
    attachFlowScroll(element);
    registerFlowViewport(anchors, element, { overlaid, narrow });
  };

  return (
    <RenderProbe id="FlowCanvas">
      <AnchorContext.Provider value={anchors}>
        <FlowLookContext.Provider value={look}>
          <EntranceContext.Provider value={editing.addEntrance}>
            <DragContext
              sensors={dnd.sensors}
              collisionDetection={dnd.collisionDetection}
              accessibility={dragAccessibility()}
              onDragMove={onDragMove}
              onDragOver={dnd.onDragMove}
              onDragStart={drawing.onDragStart}
              onDragEnd={dnd.onDragEnd}
              onDragCancel={dnd.onDragCancel}
              autoScroll={dnd.dragging === null ? SORT_AUTO_SCROLL : false}
            >
              <LinkDragContext.Provider value={dnd.dragging !== null}>
                <div className={canvasFrame({ narrow })} onClick={focusTappedField}>
                  <MissingDefinitionsNotice empty={definitions.size === 0} />
                  {narrow ? <ZoomButtons onZoom={onZoomCards} /> : null}
                  <div ref={attachScroller} className={flowScroller({ narrow })} {...pan}>
                    <ProposalLock face={face}>
                      <div ref={attachRow} className={columnRow({ narrow })} onWheel={forwardWheel}>
                        <AppInputColumn
                          narrow={narrow}
                          width={columnWidths.app}
                          zoom={zoom.app}
                          attachScroll={attachAppScroll}
                          resetKey={workflow}
                          appInputs={appInputs}
                          onNeedOptions={editing.needOptions}
                        />
                        <AppGap
                          narrow={narrow}
                          appWidth={columnWidths.app}
                          gapWidth={columnWidths.appGap}
                          onResize={resizeColumn}
                        />

                        <CardColumn
                          narrow={narrow}
                          width={columnWidths.cards}
                          zoom={zoom.cards}
                          attachScroll={attachCardScroll}
                        >
                          <FlowCardList
                            views={views}
                            definitionsLoaded={definitions.size > 0}
                            cardGroups={cardGroups}
                            preview={preview}
                            cardStates={cardStates}
                            onCommit={editing.commitValue}
                            onResizeText={editing.resizeText}
                            onNeedOptions={editing.needOptions}
                            onOpenSettings={editing.setSettingsFor}
                            actions={actions}
                            motion={motion}
                            onToggleAppInput={appInputs.toggle}
                            frames={display?.frames}
                            drawSource={drawing.source}
                          />
                        </CardColumn>
                        <VariableSide
                          narrow={narrow}
                          widths={columnWidths}
                          resetKey={workflow}
                          onResize={resizeColumn}
                        >
                          <VariablePanel
                            groups={groups}
                            width={narrow ? undefined : columnWidths.variables}
                            narrow={narrow}
                            zoom={zoom.variables}
                            attachScroll={attachVariableScroll}
                            onHoldReady={holdVariables}
                            groupOf={cardGroups.groupOf}
                            groupParents={cardGroups.groupParents}
                            groupLabels={cardGroups.groupLabels}
                            partial={drawing.partial}
                            onReveal={drawing.revealCard}
                            onRevealGroup={revealGroup}
                            onAddAfter={actions.addAfter}
                          />
                        </VariableSide>

                        <ConnectorLayer
                          resetKey={workflow}
                          boxes={boxes}
                          appGroups={appInputs.groups}
                          proxyRows={display?.proxyRows}
                          onAlign={align}
                          onInsert={actions.insertBetween}
                          onDisconnect={disconnectLinks}
                        />

                        <EmbedHost attachHost={setEmbedHost} style={overlayStyle} />
                        <DragCover />
                      </div>
                    </ProposalLock>
                  </div>
                </div>

                <FlowPopups
                  editing={editing}
                  settingsNode={settingsNode}
                  views={views}
                  allViews={allViews}
                  definitions={definitions}
                  onSettingsChange={updateNodeSettings}
                  track={motion.track}
                />

                <DragEdgeScroll columns={scrollColumns} />
                <FlowDragOverlay dragging={dnd.dragging} ghost={dnd.ghost} zoom={zoom.cards} />
              </LinkDragContext.Provider>
            </DragContext>
          </EntranceContext.Provider>
        </FlowLookContext.Provider>
      </AnchorContext.Provider>
    </RenderProbe>
  );
}
