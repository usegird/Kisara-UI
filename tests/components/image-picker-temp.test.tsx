// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { WidgetControl } from '@/components/comfy/flow/WidgetControl';
import type { NodeRow } from '@/graph/rows';
import { forgetImageProbes } from '@/store/kit/image-files-probe';
import { useDefinitionsStore } from '@/store/use-definitions-store';
import { forgetImageFiles, useImageFilesStore } from '@/store/use-image-files-store';
import { useQueueStore } from '@/store/use-queue-store';
import { useSettingsStore } from '@/store/use-settings-store';
import { useTabsStore } from '@/store/use-tabs-store';

import { sentFormOf as formOf } from '../helpers/form';
import { historyEntry, outputFile, TEST_SESSION } from '../helpers/queue';
import { nodeRow } from '../helpers/views';

const BASE = 'http://127.0.0.1:8188';

function imageRow(): NodeRow {
  return nodeRow({
    name: 'image',
    label: 'image',
    type: 'COMBO',
    value: 'a.png',
    options: ['a.png'],
    target: { kind: 'node', nodeId: 1, classType: 'LoadImage' },
    widgetName: 'image',
    imageUpload: true,
  });
}

const reloadOptions = vi.fn(() => Promise.resolve());
const originalReload = useDefinitionsStore.of('').getState().reloadOptions;

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  useSettingsStore.setState({ baseUrl: BASE });
  forgetImageFiles();
  forgetImageProbes();
  useDefinitionsStore.of('').setState({ reloadOptions });
  reloadOptions.mockClear();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  useSettingsStore.setState({ baseUrl: '' });
  useDefinitionsStore.of('').setState({ reloadOptions: originalReload });
});

async function openPicker(): Promise<HTMLElement> {
  fireEvent.click(screen.getByLabelText(/^image: .*（画像を選ぶ）/));
  return screen.findByRole('dialog');
}

describe('temp に上げる', () => {
  it('上げた画像は temp の kisara に置き、欄には書かず、選択肢は取り直さない', async () => {
    const fetchMock = vi.fn((_url: string, _init?: RequestInit) =>
      Promise.resolve(
        new Response(JSON.stringify({ name: 'c.png', subfolder: 'kisara', type: 'temp' })),
      ),
    );
    vi.stubGlobal('fetch', fetchMock);
    const onCommit = vi.fn();
    render(<WidgetControl row={imageRow()} onCommit={onCommit} />);

    const dialog = await openPicker();
    const input = dialog.querySelector('input[type="file"]');
    if (!(input instanceof HTMLInputElement)) throw new Error('ファイルの入力が無い');
    fireEvent.change(input, {
      target: { files: [new File(['x'], 'c.png', { type: 'image/png' })] },
    });

    expect(await within(dialog).findByTitle('temp/kisara/c.png')).toBeDefined();
    expect(onCommit).not.toHaveBeenCalled();
    const form = formOf(fetchMock.mock.calls.find((call) => call[0].endsWith('/upload/image')));
    expect([form?.get('type'), form?.get('subfolder')]).toEqual(['temp', 'kisara']);
    expect(reloadOptions).not.toHaveBeenCalled();
  });
});

describe('実行の temp の結果を並べる', () => {
  it('キュー列の履歴にある自分の実行の temp の画像を並べ、ほかのセッションと動画は並べない', async () => {
    useTabsStore.setState({
      tabs: [{ id: 'w', kind: 'workflow', comfyUrl: '', runSession: TEST_SESSION }],
      activeId: 'w',
    });
    useQueueStore.of('').setState({
      history: [
        historyEntry('p1', 1, { outputs: [outputFile('ComfyUI_temp_00001_.png')], finishedAt: 5 }),
        historyEntry('p2', 2, { outputs: [outputFile('clip.mp4')], finishedAt: 6 }),
        historyEntry('p3', 3, { outputs: [outputFile('other.png')], session: 'someone' }),
      ],
    });
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise(() => undefined)),
    );
    render(<WidgetControl row={imageRow()} onCommit={vi.fn()} />);

    const dialog = await openPicker();
    expect(within(dialog).getByTitle('temp/ComfyUI_temp_00001_.png')).toBeDefined();
    expect(within(dialog).queryByTitle('temp/clip.mp4')).toBeNull();
    expect(within(dialog).queryByTitle('temp/other.png')).toBeNull();
    useQueueStore.of('').setState({ history: [] });
  });
});

describe('temp の画像を input に保存する', () => {
  it('上げた temp の画像を並べ、保存を押すと読んで input に置き、置いた名前を知らせる', async () => {
    useImageFilesStore.of('').getState().noteUpload(BASE, 'kisara/c.png [temp]', 1);
    const fetchMock = vi.fn((url: string, _init?: RequestInit) =>
      Promise.resolve(
        url.includes('/view?')
          ? new Response(new Blob(['png'], { type: 'image/png' }))
          : new Response(JSON.stringify({ name: 'c.png', subfolder: '', type: 'input' })),
      ),
    );
    vi.stubGlobal('fetch', fetchMock);
    const onCommit = vi.fn();
    render(<WidgetControl row={imageRow()} onCommit={onCommit} />);

    const dialog = await openPicker();
    expect(within(dialog).getByTitle('temp/kisara/c.png')).toBeDefined();
    expect(
      within(dialog).queryByRole('button', { name: 'a.png を input フォルダに保存' }),
    ).toBeNull();

    fireEvent.click(within(dialog).getByRole('button', { name: 'c.png を input フォルダに保存' }));
    expect(await within(dialog).findByText('input フォルダに保存しました: c.png')).toBeDefined();
    const urls = fetchMock.mock.calls.map((call) => call[0]);
    expect(urls.some((url) => url.includes('/view?') && url.includes('type=temp'))).toBe(true);
    const form = formOf(fetchMock.mock.calls.find((call) => call[0].endsWith('/upload/image')));
    expect(form?.get('type')).toBe('input');
    expect(reloadOptions).toHaveBeenCalledWith(BASE, 'LoadImage');
    fireEvent.click(within(dialog).getByRole('button', { name: '画像を決定' }));
    expect(onCommit.mock.calls[0]?.[1]).toBe('c.png');
  });
});
