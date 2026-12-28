// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  CHECKPOINT_NODE,
  CHECKPOINT_WIDGET,
  EMPTY_LATENT_NODE,
  GENERATOR_TAB,
  HIRES_SWITCH_NODE,
  IMAGE_NODE,
  IMAGE_WIDGET,
  SDXL_A1111_NAME,
  SDXL_I2I_UPSCALE_NAME,
  SDXL_UPSCALE_TOUR,
  UPSCALE_BY_NODE,
  UPSCALER_TAB,
} from '@/components/comfy/tour-sdxl-upscale';
import { WorkflowStartCards } from '@/components/comfy/WorkflowStartCards';
import {
  TOUR_DETAIL_VIEWER_OPEN,
  TOUR_PICKER,
  TOUR_QUEUE_TASK,
  TOUR_RUN,
  TOUR_TASK_DETAIL,
  TOUR_VIEWER,
  TOUR_VIEWER_HANDOFF,
  tourAppInput,
  tourHandoffItem,
  tourNode,
  tourStartCard,
  tourWidget,
} from '@/components/ui/tour-anchors';
import { TourGuide } from '@/components/ui/tour-guide';
import { isAppInput } from '@/graph/app-inputs';
import { builtinTemplateSection, loadBuiltinWorkflow } from '@/graph/builtin-workflows';
import { parseWorkflow } from '@/graph/normalize';
import type { Workflow } from '@/graph/types';
import { t } from '@/i18n';
import { useSidePanelStore } from '@/store/use-side-panel-store';
import { useTourStore } from '@/store/use-tour-store';

import { template } from '../helpers/template';

afterEach(() => {
  act(() => useTourStore.getState().end());
  cleanup();
});

async function builtin(name: string): Promise<Workflow> {
  return parseWorkflow(await loadBuiltinWorkflow(template(name, { builtin: true })));
}

function nodeType(workflow: Workflow, nodeId: number): string | undefined {
  return workflow.nodes.find((node) => node.id === nodeId)?.type;
}

function targets(): string[] {
  return SDXL_UPSCALE_TOUR.steps.map((step) => step.target);
}

describe('段の操作をせずに進めたとき', () => {
  it('どの段も画面を落とさず、指す所が無いと知らせる', async () => {
    render(<TourGuide />);
    act(() => useTourStore.getState().start(SDXL_UPSCALE_TOUR));
    const picker = SDXL_UPSCALE_TOUR.steps.findIndex((step) => step.target === TOUR_PICKER);
    for (let index = 0; index < picker; index += 1) {
      act(() => useTourStore.getState().next('button'));
    }
    await waitFor(
      () =>
        expect(document.querySelector('[data-tour-bubble]')?.textContent).toContain(
          t('tour.targetMissing'),
        ),
      { timeout: 5000 },
    );
    for (let index = picker; index < SDXL_UPSCALE_TOUR.steps.length - 1; index += 1) {
      act(() => useTourStore.getState().next('button'));
    }
    expect(useTourStore.getState().index).toBe(SDXL_UPSCALE_TOUR.steps.length - 1);
  });
});

describe('生成して 2 倍に拡大するツアーの定義', () => {
  it('開き方のカードの名前は同梱の並びにある', () => {
    const names = builtinTemplateSection().templates.map((entry) => entry.name);
    expect(names).toContain(SDXL_A1111_NAME);
    expect(names).toContain(SDXL_I2I_UPSCALE_NAME);
    expect(targets()).toContain(tourStartCard(SDXL_A1111_NAME));
    expect(targets()).toContain(tourStartCard(SDXL_I2I_UPSCALE_NAME));
  });

  it('拡大の倍率はアプリ入力の Upscale by の scale_by を指す', async () => {
    const upscale = await builtin(SDXL_I2I_UPSCALE_NAME);
    expect(nodeType(upscale, UPSCALE_BY_NODE)).toBe('ImageScaleBy');
    expect(isAppInput(upscale, UPSCALE_BY_NODE, 'scale_by')).toBe(true);
    expect(targets()).toContain(tourAppInput(UPSCALE_BY_NODE, 'scale_by'));
  });

  it('大きさと Hires. fix は SDXL (A1111 like) のノードを指す', async () => {
    const txt2img = await builtin(SDXL_A1111_NAME);
    expect(nodeType(txt2img, EMPTY_LATENT_NODE)).toBe('EmptyLatentImage');
    expect(nodeType(txt2img, HIRES_SWITCH_NODE)).toBe('ComfySwitchNode');
    expect(isAppInput(txt2img, HIRES_SWITCH_NODE, 'switch')).toBe(true);
    expect(targets()).toContain(tourNode(EMPTY_LATENT_NODE));
    expect(targets()).toContain(tourAppInput(HIRES_SWITCH_NODE, 'switch'));
  });

  it('モデルは両方のワークフローのチェックポイントの欄を指す', async () => {
    for (const name of [SDXL_I2I_UPSCALE_NAME, SDXL_A1111_NAME]) {
      const workflow = await builtin(name);
      expect(nodeType(workflow, CHECKPOINT_NODE)).toBe('CheckpointLoaderSimple');
    }
    const model = tourWidget(CHECKPOINT_NODE, CHECKPOINT_WIDGET);
    expect(targets().filter((target) => target === model)).toHaveLength(2);
  });

  it('キューのカードを指す段は、右の列をタスクのタブに切り替えてから出す', () => {
    useSidePanelStore.getState().setTab('report');
    const step = SDXL_UPSCALE_TOUR.steps.find((entry) => entry.target === TOUR_QUEUE_TASK);
    step?.prepare?.();
    expect(useSidePanelStore.getState().tab).toBe('queue');
  });

  it('タスクの詳細を開いて解説してから、詳細の画像からビューワーへ移る', () => {
    const order = [TOUR_QUEUE_TASK, TOUR_TASK_DETAIL, TOUR_DETAIL_VIEWER_OPEN, TOUR_VIEWER_HANDOFF];
    const indexes = order.map((name) => targets().indexOf(name));
    expect(indexes.every((index) => index >= 0)).toBe(true);
    expect(indexes).toEqual([...indexes].sort((a, b) => a - b));
  });

  it('ワークフローの中を指す段は、その段のワークフローを開いたタブに結び付く', () => {
    const steps = SDXL_UPSCALE_TOUR.steps;
    const scopeOf = (target: string): (string | undefined)[] =>
      steps.filter((entry) => entry.target === target).map((entry) => entry.scope);
    expect(steps.find((entry) => entry.target === tourStartCard(SDXL_I2I_UPSCALE_NAME))?.bind).toBe(
      UPSCALER_TAB,
    );
    expect(steps.find((entry) => entry.target === tourStartCard(SDXL_A1111_NAME))?.bind).toBe(
      GENERATOR_TAB,
    );
    expect(scopeOf(tourAppInput(UPSCALE_BY_NODE, 'scale_by'))).toEqual([UPSCALER_TAB]);
    expect(scopeOf(tourWidget(CHECKPOINT_NODE, CHECKPOINT_WIDGET))).toEqual([
      UPSCALER_TAB,
      GENERATOR_TAB,
    ]);
    expect(scopeOf(TOUR_RUN)).toEqual([GENERATOR_TAB]);
  });

  it('渡す段の「実行」は、拡大に結び付けたタブの Image の項目を押す', async () => {
    const onPick = vi.fn();
    const onOther = vi.fn();
    render(
      <>
        <button type="button" data-tour={TOUR_VIEWER_HANDOFF}>
          handoff
        </button>
        <button
          type="button"
          data-tour={tourHandoffItem('other', IMAGE_NODE, IMAGE_WIDGET)}
          onClick={onOther}
        >
          other
        </button>
        <button
          type="button"
          data-tour={tourHandoffItem('bound', IMAGE_NODE, IMAGE_WIDGET)}
          onClick={onPick}
        >
          bound
        </button>
      </>,
    );
    const handoff = SDXL_UPSCALE_TOUR.steps.find((entry) => entry.target === TOUR_VIEWER_HANDOFF);
    await handoff?.action?.({ tabOf: (key) => (key === UPSCALER_TAB ? 'bound' : undefined) });
    expect(onPick).toHaveBeenCalledTimes(1);
    expect(onOther).not.toHaveBeenCalled();
  });

  it('渡す先の項目は SDXL i2i Upscale のアプリ入力の Image を指す', async () => {
    const upscale = await builtin(SDXL_I2I_UPSCALE_NAME);
    expect(nodeType(upscale, IMAGE_NODE)).toBe('LoadImage');
    expect(isAppInput(upscale, IMAGE_NODE, IMAGE_WIDGET)).toBe(true);
    const handoff = SDXL_UPSCALE_TOUR.steps.find((entry) => entry.target === TOUR_VIEWER_HANDOFF);
    expect(handoff?.action).toBeTypeOf('function');
  });

  it('最後の段はビューワーを指す（ビューワーがタスクの列に重なっても隠れない）', () => {
    expect(SDXL_UPSCALE_TOUR.steps.at(-1)?.target).toBe(TOUR_VIEWER);
  });

  it('操作を求める段は、道筋（どのボタンか）ではなく済んだかで進む', () => {
    const acting = SDXL_UPSCALE_TOUR.steps.filter((entry) => entry.action !== undefined);
    expect(acting.length).toBeGreaterThan(0);
    for (const entry of acting) {
      expect({ target: entry.target, done: entry.doneWhen !== undefined }).toEqual({
        target: entry.target,
        done: true,
      });
      expect(entry.advanceOn).toBeUndefined();
      expect(entry.advanceOnClickOf).toBeUndefined();
    }
  });
});

describe('開き方のカードのツアー', () => {
  it('押して OK を選ぶとツアーを始め、1 段目は SDXL i2i Upscale のカードを指す', () => {
    const noop = (): void => {};
    render(
      <WorkflowStartCards
        onOpenEmpty={noop}
        onOpenFile={noop}
        onOpenTemplate={noop}
        onOpenBuiltin={noop}
      />,
    );
    const card = screen.getByRole('button', {
      name: new RegExp(t('comfy.tour.sdxlUpscale.card.title')),
    });
    act(() => {
      fireEvent.click(card);
    });
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: t('common.ok') }));
    });

    expect(useTourStore.getState().tour?.id).toBe(SDXL_UPSCALE_TOUR.id);
    const first = SDXL_UPSCALE_TOUR.steps[0].target;
    expect(document.querySelector(`[data-tour="${first}"]`)).not.toBeNull();
  });
});
