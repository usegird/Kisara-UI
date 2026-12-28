// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { SDXL_UPSCALE_TOUR } from '@/components/comfy/tour-sdxl-upscale';
import { WorkflowStartCards } from '@/components/comfy/WorkflowStartCards';
import { loadBuiltinWorkflow } from '@/graph/builtin-workflows';
import { parseWorkflow } from '@/graph/normalize';
import { useDefinitionsStore } from '@/store/use-definitions-store';
import { useTourStore } from '@/store/use-tour-store';

import { definition, definitionMap } from '../helpers/definitions';
import { template } from '../helpers/template';

const I2I_UPSCALE = 'kisara-sdxl-i2i-upscale';

afterEach(() => {
  act(() => useTourStore.getState().end());
  cleanup();
  useDefinitionsStore.of('').setState({ definitions: new Map() });
});

async function i2iTypes(): Promise<string[]> {
  const workflow = parseWorkflow(
    await loadBuiltinWorkflow(template(I2I_UPSCALE, { builtin: true })),
  );
  return [...new Set(workflow.nodes.map((node) => node.type))];
}

function renderCards(): void {
  const noop = (): void => {};
  render(
    <WorkflowStartCards
      onOpenEmpty={noop}
      onOpenFile={noop}
      onOpenTemplate={noop}
      onOpenBuiltin={noop}
    />,
  );
}

describe('WorkflowStartCards の要る環境の印', () => {
  it('ノード定義が無い間は印を出さず、要る環境の文だけを出す', () => {
    renderCards();

    expect(screen.getByText('標準ノードのみで動作。')).not.toBeNull();
    expect(screen.queryByText(/必要なノードがそろっています|足りないノード/)).toBeNull();
  });

  it('足りないノードがあれば、その種類の名前を印の読み上げに出す', async () => {
    const types = (await i2iTypes()).filter((type) => type !== 'LoadImage');
    useDefinitionsStore.of('').setState({
      definitions: definitionMap(...types.map((type) => definition(type, []))),
    });
    renderCards();

    expect(await screen.findByText('足りないノード: LoadImage')).not.toBeNull();
    expect(screen.getByText('標準ノードのみで動作。')).not.toBeNull();
  });
});

describe('ツアーのカード', () => {
  const TITLE = 'ツアー: 生成画像から別フローで拡大する';

  function askTour(): void {
    renderCards();
    fireEvent.click(screen.getByRole('button', { name: new RegExp(TITLE) }));
  }

  it('押すと始める物の名前を出し、OK を押すまで始めない', () => {
    askTour();
    expect(screen.getByRole('alertdialog').textContent).toContain(`「${TITLE}」を始めます。`);
    expect(useTourStore.getState().tour).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'OK' }));
    expect(useTourStore.getState().tour).toBe(SDXL_UPSCALE_TOUR);
  });

  it('キャンセルなら始めずに閉じる', () => {
    askTour();
    fireEvent.click(screen.getByRole('button', { name: 'キャンセル' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(useTourStore.getState().tour).toBeNull();
  });
});
