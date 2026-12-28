// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { create } from 'zustand';

import {
  doneWhenAll,
  doneWhenGone,
  doneWhenModelAvailable,
  doneWhenShown,
  doneWhenTabSubmitted,
} from '@/components/comfy/tour-done';
import {
  CHECKPOINT_NODE,
  CHECKPOINT_WIDGET,
  SDXL_I2I_UPSCALE_NAME,
} from '@/components/comfy/tour-sdxl-upscale';
import { TourGuide } from '@/components/ui/tour-guide';
import { loadBuiltinWorkflow } from '@/graph/builtin-workflows';
import { parseWorkflow } from '@/graph/normalize';
import { t } from '@/i18n';
import { useDefinitionsStore } from '@/store/use-definitions-store';
import { useGraphStore } from '@/store/use-graph-store';
import { useModelFilesStore } from '@/store/use-model-files-store';
import { useRunReportStore } from '@/store/use-run-report-store';
import { useTourStore, type TourDefinition, type TourDone } from '@/store/use-tour-store';

import { definition, definitionMap, widget } from '../helpers/definitions';
import { modelFile, modelFolder } from '../helpers/model-files';
import { template } from '../helpers/template';
import { tourBubble as bubble } from '../helpers/tour';

const AFTER_GRACE_MS = 5000;

beforeEach(() => {
  useTourStore.getState().end();
});

afterEach(() => {
  act(() => useTourStore.getState().end());
  cleanup();
});

async function startTour(tour: TourDefinition): Promise<void> {
  await act(async () => {
    useTourStore.getState().start(tour);
    await Promise.resolve();
  });
}

function Page(): React.ReactElement {
  return (
    <>
      <div data-tour="panel">panel</div>
      <TourGuide />
    </>
  );
}

const useFlag = create<{ readonly done: boolean }>()(() => ({ done: false }));

const FLAG_DONE: TourDone = { start: () => () => useFlag.getState().done, watch: [useFlag] };

describe('結果で進む', () => {
  it('段を出した後に済んだら、操作の道筋に依らず次の段へ進む', async () => {
    act(() => useFlag.setState({ done: false }));
    render(<Page />);
    await startTour({
      id: 'done',
      steps: [
        { target: 'panel', body: 'common.ok', doneWhen: FLAG_DONE },
        { target: 'panel', body: 'common.cancel' },
      ],
    });
    await waitFor(() => expect(bubble()).not.toBeNull());
    act(() => useFlag.setState({ done: true }));
    await waitFor(() => expect(useTourStore.getState().index).toBe(1));
  });

  it('段を出したときに既に済んでいれば、自動では進まない', async () => {
    act(() => useFlag.setState({ done: true }));
    render(<Page />);
    await startTour({
      id: 'already',
      steps: [
        { target: 'panel', body: 'common.ok', doneWhen: FLAG_DONE },
        { target: 'panel', body: 'common.cancel' },
      ],
    });
    await waitFor(() => expect(bubble()).not.toBeNull());
    act(() => useFlag.setState({ done: true }));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    expect(useTourStore.getState().index).toBe(0);
  });
});

describe('見えない理由', () => {
  it('指す要素が現れなければ、しばらくして画面の上に理由を出す', async () => {
    render(<Page />);
    await startTour({ id: 'missing', steps: [{ target: 'nowhere', body: 'common.ok' }] });
    expect(bubble()).toBeNull();
    await waitFor(() => expect(bubble()?.textContent).toContain(t('tour.targetMissing')), {
      timeout: AFTER_GRACE_MS,
    });
  });

  it('待つのが正しい段は waiting の文を出し、prepare があれば「表示する」でやり直す', async () => {
    const prepare = vi.fn();
    render(<Page />);
    await startTour({
      id: 'waiting',
      steps: [
        { target: 'nowhere', body: 'common.ok', waiting: 'common.loading', prepare },
        { target: 'panel', body: 'common.cancel' },
      ],
    });
    await waitFor(() => expect(bubble()?.textContent).toContain(t('common.loading')), {
      timeout: AFTER_GRACE_MS,
    });
    expect(prepare).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: t('tour.show') }));
    expect(prepare).toHaveBeenCalledTimes(2);
    expect(useTourStore.getState().index).toBe(0);
  });

  it('prepare が失敗しても吹き出しを残し、waiting ではなく「画面に無い」と出して、戻る・終えるができる', async () => {
    const prepare = vi.fn(() => {
      throw new Error('the field is not on the screen');
    });
    render(<Page />);
    await startTour({
      id: 'prepare-failed',
      steps: [
        { target: 'panel', body: 'common.cancel' },
        { target: 'nowhere', body: 'common.ok', waiting: 'common.loading', prepare },
      ],
    });
    act(() => useTourStore.getState().next('button'));
    await waitFor(() => expect(bubble()?.textContent).toContain(t('tour.targetMissing')), {
      timeout: AFTER_GRACE_MS,
    });
    expect(bubble()?.textContent).not.toContain(t('common.loading'));

    fireEvent.click(screen.getByRole('button', { name: t('tour.show') }));
    expect(prepare).toHaveBeenCalledTimes(2);
    expect(useTourStore.getState().index).toBe(1);
    expect(bubble()?.textContent).toContain(t('tour.targetMissing'));

    prepare.mockImplementation(() => undefined as never);
    fireEvent.click(screen.getByRole('button', { name: t('tour.show') }));
    await waitFor(() => expect(bubble()?.textContent).toContain(t('common.loading')));

    fireEvent.click(screen.getByRole('button', { name: t('tour.back') }));
    await waitFor(() => expect(bubble()?.textContent).toContain(t('common.cancel')));
    fireEvent.click(screen.getByRole('button', { name: t('tour.close') }));
    await waitFor(() => expect(bubble()).toBeNull());
  });

  it('prepare が失敗した後に指す要素が現れて消えたら、waiting の文を出す', async () => {
    render(<Page />);
    await startTour({
      id: 'prepare-recovered',
      steps: [
        {
          target: 'late',
          body: 'common.ok',
          waiting: 'common.loading',
          prepare: () => {
            throw new Error('the field is not on the screen');
          },
        },
      ],
    });
    await waitFor(() => expect(bubble()?.textContent).toContain(t('tour.targetMissing')), {
      timeout: AFTER_GRACE_MS,
    });
    const late = document.createElement('div');
    late.dataset.tour = 'late';
    document.body.append(late);
    try {
      await waitFor(() => expect(bubble()?.textContent).not.toContain(t('tour.targetMissing')));
    } finally {
      late.remove();
    }
    await waitFor(() => expect(bubble()?.textContent).toContain(t('common.loading')), {
      timeout: AFTER_GRACE_MS,
    });
  });

  it('指す要素の中央でいちばん上が要素の外の物なら、隠れていると出す', async () => {
    const cover = document.createElement('div');
    document.body.append(cover);
    Object.defineProperty(document, 'elementsFromPoint', {
      value: () => [cover],
      configurable: true,
    });
    try {
      render(<Page />);
      await startTour({ id: 'covered', steps: [{ target: 'panel', body: 'common.ok' }] });
      await waitFor(() => expect(bubble()?.textContent).toContain(t('tour.targetCovered')), {
        timeout: AFTER_GRACE_MS,
      });
    } finally {
      Reflect.deleteProperty(document, 'elementsFromPoint');
      cover.remove();
    }
  });
});

describe('ComfyUI のタブの「済んだか」の判定', () => {
  const context = (
    tabs: Record<string, string>,
  ): { tabOf: (key: string) => string | undefined } => ({
    tabOf: (key) => tabs[key],
  });

  it('タブの実行が段を出した後に新しく送られたら済む（前からある報告では済まない）', () => {
    act(() => useRunReportStore.getState().begin('tab-a', []));
    const check = doneWhenTabSubmitted('upscaler').start(context({ upscaler: 'tab-a' }));
    expect(check()).toBe(false);
    act(() => useRunReportStore.getState().begin('tab-b', []));
    expect(check()).toBe(false);
    act(() => useRunReportStore.getState().begin('tab-a', []));
    expect(check()).toBe(true);
  });

  it('要素の出入りと、どれもが済んだか', () => {
    const element = document.createElement('div');
    element.dataset.tour = 'shown';
    const shown = doneWhenShown('shown').start(context({}));
    const gone = doneWhenGone('shown').start(context({}));
    const both = doneWhenAll(doneWhenShown('shown'), doneWhenGone('shown')).start(context({}));
    expect([shown(), gone()]).toEqual([false, true]);
    document.body.append(element);
    expect([shown(), gone(), both()]).toEqual([true, false, false]);
    element.remove();
  });

  it('モデルの欄の値が接続先の一覧のどれかにあれば済む（同梱の名指しと違うモデルでも）', async () => {
    const workflow = parseWorkflow(
      await loadBuiltinWorkflow(template(SDXL_I2I_UPSCALE_NAME, { builtin: true })),
    );
    const checkpoint = definition('CheckpointLoaderSimple', [widget(CHECKPOINT_WIDGET, 'COMBO')]);
    act(() => {
      useGraphStore.setState({ workflow });
      useDefinitionsStore.of('').setState({ definitions: definitionMap(checkpoint) });
      useModelFilesStore.of('').setState({ folders: new Map() });
    });
    const check = doneWhenModelAvailable(CHECKPOINT_NODE, CHECKPOINT_WIDGET).start(context({}));
    expect(check()).toBe(false);
    const folders = (names: readonly string[]): void => {
      act(() => {
        useModelFilesStore.of('').setState({
          folders: new Map([['checkpoints', modelFolder(names.map((name) => modelFile(name)))]]),
        });
      });
    };
    folders(['other.safetensors']);
    expect(check()).toBe(false);
    act(() => {
      useGraphStore.setState({
        workflow: {
          ...workflow,
          nodes: workflow.nodes.map((node) =>
            node.id === CHECKPOINT_NODE ? { ...node, widgets_values: ['other.safetensors'] } : node,
          ),
        },
      });
    });
    expect(check()).toBe(true);
  });
});
