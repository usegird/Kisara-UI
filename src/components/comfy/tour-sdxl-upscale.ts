import {
  doneWhenAll,
  doneWhenGone,
  doneWhenModelAvailable,
  doneWhenShown,
  doneWhenTabSubmitted,
  doneWhenViewerColumns,
} from '@/components/comfy/tour-done';
import {
  TOUR_DETAIL_VIEWER_OPEN,
  TOUR_PICKER,
  TOUR_PICKER_DECIDE,
  TOUR_PICKER_OPEN,
  TOUR_QUEUE_TASK,
  TOUR_RUN,
  TOUR_TASK_DETAIL,
  TOUR_VIEWER,
  TOUR_VIEWER_COLS,
  TOUR_VIEWER_COLS_UP,
  TOUR_VIEWER_HANDOFF,
  tourAppInput,
  tourHandoffItem,
  tourNode,
  tourStartCard,
  tourTabAdd,
  tourWidget,
} from '@/components/ui/tour-anchors';
import type { MessageKey } from '@/i18n';
import { findTourTarget, waitForTourTarget } from '@/lib/tour-target';
import { useSidePanelStore } from '@/store/use-side-panel-store';
import { useTabsStore } from '@/store/use-tabs-store';
import type { TourContext, TourDefinition, TourStep } from '@/store/use-tour-store';

export const SDXL_A1111_NAME = 'kisara-sdxl-a1111';
export const SDXL_I2I_UPSCALE_NAME = 'kisara-sdxl-i2i-upscale';

export const UPSCALER_TAB = 'upscaler';
export const GENERATOR_TAB = 'generator';

export const CHECKPOINT_NODE = 1;
export const CHECKPOINT_WIDGET = 'ckpt_name';
export const UPSCALE_BY_NODE = 6;
export const EMPTY_LATENT_NODE = 5;
export const HIRES_SWITCH_NODE = 13;
export const IMAGE_NODE = 5;
export const IMAGE_WIDGET = 'image';

const WORKFLOW_TAB_KIND = 'workflow';
const MENU_WAIT_MS = 3000;

function showQueueTab(): void {
  useSidePanelStore.getState().setTab('queue');
}

function addWorkflowTab(): void {
  useTabsStore.getState().addTab();
}

function pressEnabled(element: HTMLElement | null | undefined, what: string): void {
  if (element === null || element === undefined) throw new Error(`${what} is not on the screen`);
  if (element instanceof HTMLButtonElement && element.disabled) {
    throw new Error(`${what} is disabled`);
  }
  element.click();
}

function openCheckpointPicker(): void {
  const row = findTourTarget(tourWidget(CHECKPOINT_NODE, CHECKPOINT_WIDGET));
  pressEnabled(
    row?.querySelector<HTMLElement>(`[data-tour~="${TOUR_PICKER_OPEN}"]`),
    'model field',
  );
}

function decideInPicker(): void {
  const picker = findTourTarget(TOUR_PICKER);
  pressEnabled(
    picker?.querySelector<HTMLElement>(`[data-tour~="${TOUR_PICKER_DECIDE}"]`),
    'decide',
  );
}

function increaseColumns(): void {
  pressEnabled(findTourTarget(TOUR_VIEWER_COLS_UP), 'columns');
}

function upscalerItemOf(context: TourContext): string | undefined {
  const tabId = context.tabOf(UPSCALER_TAB);
  return tabId === undefined ? undefined : tourHandoffItem(tabId, IMAGE_NODE, IMAGE_WIDGET);
}

async function handoffToUpscaler(context: TourContext): Promise<void> {
  const name = upscalerItemOf(context);
  if (name === undefined) throw new Error('the upscaler tab is not bound');
  pressEnabled(findTourTarget(TOUR_VIEWER_HANDOFF), 'handoff button');
  pressEnabled(await waitForTourTarget(name, MENU_WAIT_MS), 'upscaler item');
}

type StepKey =
  | 'openUpscaler'
  | 'pickerOpen'
  | 'pickerChoose'
  | 'scale'
  | 'addTab'
  | 'openGenerator'
  | 'modelGenerator'
  | 'pickerChooseGenerator'
  | 'size'
  | 'stages'
  | 'run'
  | 'openDetail'
  | 'detail'
  | 'openViewer'
  | 'handoff'
  | 'columns'
  | 'result';

function step(key: StepKey, fields: Omit<TourStep, 'title' | 'body'>): TourStep {
  return {
    ...fields,
    title: `comfy.tour.sdxlUpscale.${key}.title`,
    body: `comfy.tour.sdxlUpscale.${key}.body`,
  };
}

function pressTarget(name: string): () => void {
  return () => pressEnabled(findTourTarget(name), name);
}

function ensureCheckpointPicker(): void {
  if (findTourTarget(TOUR_PICKER) === null) openCheckpointPicker();
}

const MODEL_CHOSEN = doneWhenAll(
  doneWhenGone(TOUR_PICKER),
  doneWhenModelAvailable(CHECKPOINT_NODE, CHECKPOINT_WIDGET),
);

const PICKER_CLOSED: MessageKey = 'comfy.tour.sdxlUpscale.pickerChoose.waiting';

export const SDXL_UPSCALE_TOUR: TourDefinition = {
  id: 'sdxl-upscale',
  steps: [
    step('openUpscaler', {
      target: tourStartCard(SDXL_I2I_UPSCALE_NAME),
      action: pressTarget(tourStartCard(SDXL_I2I_UPSCALE_NAME)),
      doneWhen: doneWhenShown(tourAppInput(UPSCALE_BY_NODE, 'scale_by')),
      bind: UPSCALER_TAB,
    }),
    step('pickerOpen', {
      target: tourWidget(CHECKPOINT_NODE, CHECKPOINT_WIDGET),
      action: openCheckpointPicker,
      doneWhen: doneWhenShown(TOUR_PICKER),
      scope: UPSCALER_TAB,
    }),
    step('pickerChoose', {
      target: TOUR_PICKER,
      action: decideInPicker,
      doneWhen: MODEL_CHOSEN,
      prepare: ensureCheckpointPicker,
      waiting: PICKER_CLOSED,
      scope: UPSCALER_TAB,
    }),
    step('scale', { target: tourAppInput(UPSCALE_BY_NODE, 'scale_by'), scope: UPSCALER_TAB }),
    step('addTab', {
      target: tourTabAdd(WORKFLOW_TAB_KIND),
      action: addWorkflowTab,
      doneWhen: doneWhenShown(tourStartCard(SDXL_A1111_NAME)),
    }),
    step('openGenerator', {
      target: tourStartCard(SDXL_A1111_NAME),
      action: pressTarget(tourStartCard(SDXL_A1111_NAME)),
      doneWhen: doneWhenShown(tourAppInput(HIRES_SWITCH_NODE, 'switch')),
      bind: GENERATOR_TAB,
    }),
    step('modelGenerator', {
      target: tourWidget(CHECKPOINT_NODE, CHECKPOINT_WIDGET),
      action: openCheckpointPicker,
      doneWhen: doneWhenShown(TOUR_PICKER),
      scope: GENERATOR_TAB,
    }),
    step('pickerChooseGenerator', {
      target: TOUR_PICKER,
      action: decideInPicker,
      doneWhen: MODEL_CHOSEN,
      prepare: ensureCheckpointPicker,
      waiting: PICKER_CLOSED,
      scope: GENERATOR_TAB,
    }),
    step('size', { target: tourNode(EMPTY_LATENT_NODE), scope: GENERATOR_TAB }),
    step('stages', { target: tourAppInput(HIRES_SWITCH_NODE, 'switch'), scope: GENERATOR_TAB }),
    step('run', {
      target: TOUR_RUN,
      action: pressTarget(TOUR_RUN),
      doneWhen: doneWhenTabSubmitted(GENERATOR_TAB),
      scope: GENERATOR_TAB,
    }),
    step('openDetail', {
      target: TOUR_QUEUE_TASK,
      action: pressTarget(TOUR_QUEUE_TASK),
      doneWhen: doneWhenShown(TOUR_TASK_DETAIL),
      prepare: showQueueTab,
      waiting: 'comfy.tour.sdxlUpscale.openDetail.waiting',
    }),
    step('detail', { target: TOUR_TASK_DETAIL }),
    step('openViewer', {
      target: TOUR_DETAIL_VIEWER_OPEN,
      action: pressTarget(TOUR_DETAIL_VIEWER_OPEN),
      doneWhen: doneWhenShown(TOUR_VIEWER),
      scope: GENERATOR_TAB,
    }),
    step('handoff', {
      target: TOUR_VIEWER_HANDOFF,
      action: handoffToUpscaler,
      doneWhen: doneWhenTabSubmitted(UPSCALER_TAB),
    }),
    step('columns', {
      target: TOUR_VIEWER_COLS,
      action: increaseColumns,
      doneWhen: doneWhenViewerColumns(2),
      scope: GENERATOR_TAB,
    }),
    step('result', { target: TOUR_VIEWER, scope: GENERATOR_TAB }),
  ],
};
