// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { listSavedWorkflows, ownerOf, removeWorkflow } from '@/comfy/workflows';
import { WorkflowListDrawer } from '@/components/comfy/WorkflowListDrawer';
import { PRESS_GUARD_MS } from '@/lib/press-guard';
import { useConnectionStore } from '@/store/use-connection-store';

vi.mock('@/comfy/workflows', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/comfy/workflows')>()),
  listSavedWorkflows: vi.fn(),
  ownerOf: vi.fn(),
  removeWorkflow: vi.fn(),
}));

const list = vi.mocked(listSavedWorkflows);
const owner = vi.mocked(ownerOf);
const remove = vi.mocked(removeWorkflow);
const saved = { name: 'cat.json', path: 'cat.json', modified: 0, size: 1 };

function renderDrawer(pinned = false) {
  const props = {
    baseUrl: 'http://comfy',
    pinned,
    onClose: vi.fn(),
    onOpenEmpty: vi.fn(),
    onOpenFile: vi.fn(),
    onOpenTemplate: vi.fn(),
    onOpenSaved: vi.fn(),
  };
  render(<WorkflowListDrawer {...props} />);
  return props;
}

beforeEach(() => {
  list.mockReset();
  owner.mockReset();
  remove.mockReset();
  list.mockResolvedValue([saved]);
  useConnectionStore.of('').setState({ status: 'connected' });
});

afterEach(() => {
  cleanup();
  useConnectionStore.of('').setState({ status: 'disconnected' });
});

describe('ワークフローの一覧', () => {
  it('上に開く入口 3 つ、その下に保存されたワークフローを出し、選ぶと引っ込めて開く', async () => {
    const props = renderDrawer();
    const names = screen.getAllByRole('button').map((button) => button.textContent);
    expect(names.slice(0, 3)).toEqual(['空で開く', 'ファイルから開く', 'テンプレートから開く']);

    expect(await screen.findByRole('heading', { name: 'それより前' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'cat.json' }));
    expect(props.onClose).toHaveBeenCalledTimes(1);
    expect(props.onOpenSaved).toHaveBeenLastCalledWith(saved, true);

    vi.useFakeTimers();
    vi.setSystemTime(Date.now() + 10 * PRESS_GUARD_MS);
    fireEvent.click(screen.getByRole('button', { name: 'cat.json を別のタブで開く' }));
    expect(props.onOpenSaved).toHaveBeenLastCalledWith(saved, false);
    vi.useRealTimers();

    fireEvent.click(screen.getByRole('button', { name: 'ファイルから開く' }));
    expect(props.onOpenFile).toHaveBeenCalledTimes(1);
  });

  it('つないでいない間は空・テンプレートを押せず、一覧を取りに行かない', () => {
    useConnectionStore.of('').setState({ status: 'disconnected' });
    renderDrawer();
    expect(screen.getByRole('button', { name: '空で開く' }).hasAttribute('disabled')).toBe(true);
    expect(screen.getByText('先に接続してください')).toBeTruthy();
    expect(list).not.toHaveBeenCalled();
    expect(screen.queryByRole('searchbox')).toBeNull();
  });

  it('絞り込みの欄に打つと、名前かフォルダに語を含むものだけを残す（取り直さない）', async () => {
    const dog = { name: 'dog', path: 'animals/dog.json', modified: 0, size: 1 };
    list.mockResolvedValue([saved, dog]);
    renderDrawer();
    await screen.findByRole('button', { name: 'dog' });

    const field = screen.getByRole('searchbox', { name: 'ワークフローを絞り込む' });
    fireEvent.change(field, { target: { value: 'ANIMALS' } });
    expect(screen.getByRole('button', { name: 'dog' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'cat.json' })).toBeNull();

    fireEvent.change(field, { target: { value: 'bird' } });
    expect(screen.getByText('該当するワークフローがありません')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: '絞り込みを解除' }));
    expect(document.activeElement).toBe(field);
    expect(screen.queryByRole('button', { name: '絞り込みを解除' })).toBeNull();
    expect(screen.getByRole('button', { name: 'cat.json' })).toBeTruthy();
    expect(list).toHaveBeenCalledTimes(1);
  });

  it('変換中の Esc では引っ込めない', () => {
    const props = renderDrawer();
    fireEvent.keyDown(screen.getByRole('searchbox'), { key: 'Escape', isComposing: true });
    expect(props.onClose).not.toHaveBeenCalled();
  });

  it('外を押すか Esc で引っ込める', () => {
    const props = renderDrawer();
    fireEvent.keyDown(document, { key: 'Escape' });
    fireEvent.pointerDown(document.body);
    expect(props.onClose).toHaveBeenCalledTimes(2);
  });

  it('ワークフローを開いていないタブで出し続けるときは、外を押しても Esc でも引っ込めない', () => {
    const props = renderDrawer(true);
    fireEvent.keyDown(document, { key: 'Escape' });
    fireEvent.pointerDown(document.body);
    expect(props.onClose).not.toHaveBeenCalled();
  });

  it('削除は確かめてから行い、行だけを外す。確かめている間は引っ込めない', async () => {
    owner.mockResolvedValue('own');
    remove.mockResolvedValue(true);
    const props = renderDrawer();
    fireEvent.click(await screen.findByRole('button', { name: 'cat.json を削除' }));

    const confirm = await screen.findByRole('button', { name: '削除' });
    expect(remove).not.toHaveBeenCalled();
    fireEvent.pointerDown(confirm);
    fireEvent.click(confirm);

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'cat.json' })).toBeNull();
    });
    expect(remove.mock.calls[0]?.slice(0, 2)).toEqual(['http://comfy', 'cat.json']);
    expect(props.onClose).not.toHaveBeenCalled();
    expect(list).toHaveBeenCalledTimes(1);
  });

  it('KisaraUI が作っていないファイルは、確かめずに断る', async () => {
    owner.mockResolvedValue('foreign');
    list.mockResolvedValue([{ ...saved, name: 'dog', path: 'dog.json' }]);
    renderDrawer();
    fireEvent.click(await screen.findByRole('button', { name: 'dog を削除' }));
    await waitFor(() => {
      expect(owner).toHaveBeenCalledTimes(1);
    });
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(remove).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'dog' })).toBeTruthy();
  });
});
