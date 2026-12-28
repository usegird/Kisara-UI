// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { MissingBypassDialog } from '@/components/comfy/dialogs/MissingBypassDialog';
import type { MissingBypassPlan } from '@/graph/missing-node-bypass';
import { t } from '@/i18n';
import { useGraphStore } from '@/store/use-graph-store';
import { useMissingBypassStore } from '@/store/use-missing-bypass-store';

import { LEAK_ALLOWANCE, LEAK_ROUNDS, leakWatch } from '../helpers/leak';
import { node } from '../helpers/workflow';

afterEach(() => {
  act(() => useMissingBypassStore.getState().answer(false));
  cleanup();
});

const PLAN: MissingBypassPlan = {
  missing: [{ id: '3', classType: 'ImpactWildcardEncode' }],
  convertible: [],
  dependents: [{ id: '11', classType: 'FaceDetailer' }],
  runnable: true,
};

function ask(plan = PLAN): Promise<boolean> {
  let answer: Promise<boolean> = Promise.resolve(false);
  act(() => {
    answer = useMissingBypassStore.getState().ask(plan);
  });
  return answer;
}

describe('MissingBypassDialog', () => {
  it('実行できないノードをカードの番号・名前・理由で 1 行ずつ並べ、全文を指したときの説明に出す', async () => {
    useGraphStore.getState().loadWorkflow({
      nodes: [node(5, 'LoadImage'), node(3, 'ImpactWildcardEncode'), node(11, 'FaceDetailer')],
      links: [],
    });
    render(<MissingBypassDialog />);
    void ask();

    expect(await screen.findByText(t('run.missingNodes.listHeading'))).toBeTruthy();
    const rows = screen.getAllByRole('listitem');
    expect(rows.map((row) => row.getAttribute('title'))).toEqual([
      t('run.missingNodes.row', {
        index: '1',
        name: 'ImpactWildcardEncode',
        reason: t('run.missingNodes.reasonNotInstalled'),
      }),
      t('run.missingNodes.row', {
        index: '3',
        name: 'FaceDetailer',
        reason: t('run.missingNodes.reasonDependent'),
      }),
    ]);
    expect(rows[0]?.className).toContain('truncate');
  });

  it('カードが引けないノードは番号を出さず種類の名前で並べ、選ぶと true を返す', async () => {
    useGraphStore.getState().loadWorkflow({ nodes: [], links: [] });
    render(<MissingBypassDialog />);
    const answer = ask();

    const row = (await screen.findAllByRole('listitem'))[0];
    expect(row?.getAttribute('title')).toBe(
      t('run.missingNodes.rowUnnumbered', {
        name: 'ImpactWildcardEncode',
        reason: t('run.missingNodes.reasonNotInstalled'),
      }),
    );
    fireEvent.click(screen.getByRole('button', { name: t('run.missingNodes.confirm') }));

    await expect(answer).resolves.toBe(true);
    expect(useMissingBypassStore.getState().question).toBeNull();
  });

  it('変換できるノードがあれば、変換を勧める本文と理由を出す', async () => {
    useGraphStore.getState().loadWorkflow({ nodes: [], links: [] });
    render(<MissingBypassDialog />);
    void ask({
      missing: [],
      convertible: [{ id: '2', classType: 'Power Lora Loader (rgthree)' }],
      dependents: [],
      runnable: true,
    });

    const dialog = await screen.findByRole('alertdialog');
    expect(dialog.textContent).toContain(t('run.missingNodes.bodyConvertible'));
    expect(screen.getByRole('listitem').getAttribute('title')).toBe(
      t('run.missingNodes.rowUnnumbered', {
        name: 'Power Lora Loader (rgthree)',
        reason: t('run.missingNodes.reasonConvertible'),
      }),
    );
  });

  it('問いを出して閉じるのを繰り返しても、ダイアログが残らない', async () => {
    const leak = leakWatch();
    render(<MissingBypassDialog />);
    for (let round = 0; round < LEAK_ROUNDS; round += 1) {
      void ask();
      leak.watch(await screen.findByRole('alertdialog'));
      act(() => useMissingBypassStore.getState().answer(false));
      await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    }

    expect(await leak.survivors()).toBeLessThanOrEqual(LEAK_ALLOWANCE);
  });
});
