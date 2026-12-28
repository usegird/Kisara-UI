// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { TemplatePickerDialog } from '@/components/comfy/dialogs/TemplatePickerDialog';
import type { WorkflowTemplate } from '@/graph/template-filter';
import { comfyPort, installComfyPort } from '@/store/ports/comfy-port';
import { useDefinitionsStore } from '@/store/use-definitions-store';

import { markComfyReachable } from '../helpers/connection';
import { definition, definitionMap } from '../helpers/definitions';
import { LEAK_ALLOWANCE, LEAK_ROUNDS, leakWatch } from '../helpers/leak';
import { template } from '../helpers/template';
import { bareNode } from '../helpers/workflow';

beforeEach(markComfyReachable);

const ALPHA = template('alpha', { description: 'Alpha の説明', tags: ['video'] });
const BETA = template('beta');
const GAMMA = template('gamma');
const INFO_WAIT = { timeout: 2000 };
const BODY = {
  nodes: [bareNode({ id: 1, type: 'KnownA' }), bareNode({ id: 2, type: 'MissingX' })],
  links: [],
};
let original: ReturnType<typeof comfyPort>;
let fetchTemplate: ReturnType<typeof vi.fn<(baseUrl: string, name: string) => Promise<unknown>>>;

beforeEach(() => {
  original = comfyPort();
  fetchTemplate = vi.fn((_: string, name: string) =>
    name === 'gamma' ? Promise.reject(new Error('gone')) : Promise.resolve(BODY),
  );
  useDefinitionsStore.of('').setState({ definitions: definitionMap(definition('KnownA', [])) });
  installComfyPort({
    ...original,
    workflows: {
      ...original.workflows,
      listTemplates: () =>
        Promise.resolve({
          sections: [{ title: 'Cat', templates: [ALPHA, BETA, GAMMA] }],
          fellBack: false,
        }),
      templateThumbnailSrc: (_, picked) => (picked.name === 'beta' ? 'http://x/beta-1.webp' : null),
      fetchTemplate,
    },
  });
});

afterEach(() => {
  cleanup();
  installComfyPort(original);
  useDefinitionsStore.of('').setState({ definitions: new Map() });
});

function renderPicker(onSelect = vi.fn<(picked: WorkflowTemplate) => void>()): {
  onSelect: typeof onSelect;
  onClose: () => void;
} {
  const onClose = vi.fn();
  render(<TemplatePickerDialog open baseUrl="http://x" onSelect={onSelect} onClose={onClose} />);
  return { onSelect, onClose };
}

async function card(name = 'alpha'): Promise<HTMLElement> {
  return screen.findByRole('button', { name: new RegExp(`^${name}`) });
}

describe('テンプレートの選択', () => {
  it('サムネイルは、情報がカードに重なるかによらず情報に出す', async () => {
    renderPicker();
    fireEvent.click(await card('beta'), { detail: 1 });

    const info = await screen.findByRole(
      'complementary',
      { name: 'テンプレートの情報' },
      INFO_WAIT,
    );
    expect(within(info).getByRole('img', { name: 'beta のサムネイル' })).not.toBeNull();
  });

  it('押すと選んで情報を出し、開かない。決定で開く', async () => {
    const { onSelect } = renderPicker();
    fireEvent.click(await card(), { detail: 1 });

    expect((await card()).getAttribute('aria-pressed')).toBe('true');
    const info = await screen.findByRole(
      'complementary',
      { name: 'テンプレートの情報' },
      INFO_WAIT,
    );
    expect(within(info).getByText('video')).not.toBeNull();
    expect(onSelect).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'テンプレートを開く' }));
    expect(onSelect.mock.calls.map(([picked]) => picked.name)).toEqual(['alpha']);
  });

  it('選んでいなければ決定は押せない', async () => {
    renderPicker();
    await card();

    const decide = screen.getByRole('button', { name: 'テンプレートを開く' });
    expect((decide as HTMLButtonElement).disabled).toBe(true);
  });

  it('ダブルクリックで開く', async () => {
    const { onSelect } = renderPicker();
    fireEvent.doubleClick(await card('beta'));

    expect(onSelect.mock.calls.map(([picked]) => picked.name)).toEqual(['beta']);
  });

  it('選んでいるカードで Enter を押すと開く', async () => {
    const { onSelect } = renderPicker();
    const gamma = await card('gamma');
    fireEvent.click(gamma, { detail: 1 });
    fireEvent.keyDown(gamma, { key: 'Enter' });

    expect(onSelect.mock.calls.map(([picked]) => picked.name)).toEqual(['gamma']);
  });

  it('Escape は先に選択を外し、ダイアログは閉じない', async () => {
    const { onClose } = renderPicker();
    const alpha = await card();
    fireEvent.click(alpha, { detail: 1 });
    fireEvent.keyDown(alpha, { key: 'Escape' });

    expect(alpha.getAttribute('aria-pressed')).toBe('false');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('情報を出して閉じるのを繰り返しても、情報の欄が残らない', async () => {
    const leak = leakWatch();
    renderPicker();
    const alpha = await card();

    for (let round = 0; round < LEAK_ROUNDS; round += 1) {
      fireEvent.click(alpha, { detail: 1 });
      leak.watch(
        await screen.findByRole('complementary', { name: 'テンプレートの情報' }, INFO_WAIT),
      );
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: '情報を閉じる' }));
        await Promise.resolve();
      });
    }

    expect(await leak.survivors()).toBeLessThanOrEqual(LEAK_ALLOWANCE);
  });
});

describe('テンプレートの必要なノード', () => {
  it('情報を出したテンプレートの本体を取り、足りないノードを出す', async () => {
    renderPicker();
    fireEvent.click(await card(), { detail: 1 });

    expect(await screen.findByText('MissingX が必要。', {}, INFO_WAIT)).not.toBeNull();
    expect(fetchTemplate.mock.calls.map(([, name]) => name)).toEqual(['alpha']);
  });

  it('同じテンプレートを選び直しても、本体は取り直さない', async () => {
    renderPicker();
    const alpha = await card();
    fireEvent.click(alpha, { detail: 1 });
    await screen.findByText('MissingX が必要。', {}, INFO_WAIT);

    fireEvent.click(alpha, { detail: 1 });
    fireEvent.click(alpha, { detail: 1 });
    expect(await screen.findByText('MissingX が必要。', {}, INFO_WAIT)).not.toBeNull();
    expect(fetchTemplate).toHaveBeenCalledTimes(1);
  });

  it('本体を取れないときは、確かめられなかったと出す', async () => {
    renderPicker();
    fireEvent.click(await card('gamma'), { detail: 1 });

    const failed = '必要なノードを確かめられませんでした。';
    expect(await screen.findByText(failed, {}, INFO_WAIT)).not.toBeNull();
  });
});
