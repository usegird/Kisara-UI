// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { hasInputImagePreview } from '@/components/comfy/flow/image-input';
import { InputImagePreview } from '@/components/comfy/flow/InputImagePreview';
import type { NodeRow } from '@/graph/rows';
import { useSettingsStore } from '@/store/use-settings-store';

import { markComfyReachable } from '../helpers/connection';
import { nodeRow } from '../helpers/views';

beforeEach(markComfyReachable);

const BASE = 'http://127.0.0.1:8188';

function imageRow(overrides: Partial<NodeRow> = {}): NodeRow {
  return nodeRow({
    name: 'image',
    label: 'image',
    type: 'COMBO',
    value: 'sub/a.png',
    options: ['sub/a.png', 'b.png'],
    target: { kind: 'node', nodeId: 1, classType: 'LoadImage' },
    widgetName: 'image',
    imageUpload: true,
    ...overrides,
  });
}

beforeEach(() => {
  useSettingsStore.setState({ baseUrl: BASE });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  useSettingsStore.setState({ baseUrl: '' });
});

describe('選んだ画像のプレビュー', () => {
  it('未接続の画像の欄で、値があり、アプリ入力にしていないときだけ出す', () => {
    expect(hasInputImagePreview(imageRow())).toBe(true);
    expect(hasInputImagePreview(imageRow({ value: '' }))).toBe(false);
    expect(hasInputImagePreview(imageRow({ appInput: true }))).toBe(false);
    expect(hasInputImagePreview(imageRow({ kind: 'link' }))).toBe(false);
    expect(hasInputImagePreview(imageRow({ imageUpload: false }))).toBe(false);
  });

  it('入力フォルダの画像を `/view` で出し、押すと画像を選ぶダイアログを開く', async () => {
    render(<InputImagePreview row={imageRow()} value="sub/a.png" onPlace={vi.fn()} />);
    const button = screen.getByRole('button', { name: 'image の画像を選ぶ' });
    const src = button.querySelector('img')?.getAttribute('src') ?? '';
    expect(src).toContain('/view?');
    expect(src).toContain('subfolder=sub');

    fireEvent.click(button);
    expect(await screen.findByTitle('input/b.png')).toBeDefined();
  });

  it('読めない画像なら出さない', () => {
    render(<InputImagePreview row={imageRow()} value="sub/a.png" onPlace={vi.fn()} />);
    const image = screen.getByRole('button').querySelector('img');
    if (image === null) throw new Error('no image');
    fireEvent.error(image);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('つないでいない（接続先が無い）なら出さない', () => {
    useSettingsStore.setState({ baseUrl: '' });
    render(<InputImagePreview row={imageRow()} value="sub/a.png" onPlace={vi.fn()} />);
    expect(screen.queryByRole('button')).toBeNull();
  });
});
