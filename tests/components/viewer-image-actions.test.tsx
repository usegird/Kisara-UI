// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DetailImageFrame } from '@/components/comfy/queue/DetailImageColumn';
import { ViewerImageActions } from '@/components/comfy/queue/ViewerImageActions';
import { PRESS_GUARD_MS } from '@/lib/press-guard';
import { startChatWithAvatar } from '@/store/chat/avatar-chat';
import { memoryTable } from '@/store/persist/chat-repo';
import { installAvatarTable, useAvatarsStore } from '@/store/use-avatars-store';
import { useChatStore } from '@/store/use-chat-store';
import { forgetImageFiles, selectCatalog, useImageFilesStore } from '@/store/use-image-files-store';
import { useSettingsStore } from '@/store/use-settings-store';
import { useTabsStore } from '@/store/use-tabs-store';

import { sentFormOf as formOf } from '../helpers/form';
import { outputFile } from '../helpers/queue';

vi.mock('@/lib/digest', async (original) => ({
  ...(await original<typeof import('@/lib/digest')>()),
  sha256Hex: () => Promise.resolve('hash-of-comfy'),
}));

const BASE = 'http://127.0.0.1:8188';

beforeEach(() => {
  useSettingsStore.setState({ baseUrl: BASE });
  forgetImageFiles();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  useSettingsStore.setState({ baseUrl: '' });
});

describe('画像の右上の操作', () => {
  it('output の画像にはフローへ渡すだけを出し、output に保存は出さない', () => {
    render(<ViewerImageActions file={outputFile('a.png', 'output')} />);
    expect(screen.getByRole('button', { name: 'この画像でワークフローを実行' })).toBeDefined();
    expect(screen.queryByRole('button', { name: 'a.png を output フォルダに保存' })).toBeNull();
  });

  it('ビューワーでも詳細でも、左からアバター・フローへ渡す・output に保存の順に並べる', () => {
    for (const place of ['corner', 'row'] as const) {
      render(<ViewerImageActions file={outputFile('a.png', 'temp')} place={place} />);
      expect(
        screen.getAllByRole('button').map((button) => button.getAttribute('aria-label')),
      ).toEqual([
        'この画像をアバターにして新しいチャットを始める',
        'この画像でワークフローを実行',
        'a.png を output フォルダに保存',
      ]);
      cleanup();
    }
  });

  it('temp の画像は output に保存でき、読んで type=output で置き、リストに足す。押しても枠へ伝えない', async () => {
    const fetchMock = vi.fn((url: string, _init?: RequestInit) =>
      Promise.resolve(
        url.includes('/view?')
          ? new Response(new Blob(['png'], { type: 'image/png' }))
          : new Response(JSON.stringify({ name: 'b.png', subfolder: '', type: 'output' })),
      ),
    );
    vi.stubGlobal('fetch', fetchMock);
    const onCellClick = vi.fn();
    render(
      <div onClick={onCellClick}>
        <ViewerImageActions file={outputFile('b.png', 'temp')} />
      </div>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'b.png を output フォルダに保存' }));
    await waitFor(() =>
      expect(fetchMock.mock.calls.some((call) => call[0].endsWith('/upload/image'))).toBe(true),
    );
    const upload = fetchMock.mock.calls.find((call) => call[0].endsWith('/upload/image'));
    expect(formOf(upload)?.get('type')).toBe('output');
    expect(onCellClick).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(selectCatalog(useImageFilesStore.of('').getState(), BASE).has('output||b.png')).toBe(
        true,
      ),
    );
  });
});

describe('アバターにして会話を始める', () => {
  const LABEL = 'この画像をアバターにして新しいチャットを始める';
  const png = (): Response => new Response(new Blob(['png'], { type: 'image/png' }));

  beforeEach(() => {
    installAvatarTable(memoryTable());
    useAvatarsStore.setState({ avatars: {}, loaded: false });
    useTabsStore.setState({
      tabs: [{ id: 'tab-1', kind: 'chat', comfyUrl: '', chatId: 'now' }],
      activeId: 'tab-1',
    });
  });

  afterEach(async () => {
    installAvatarTable(null);
    await new Promise((resolve) => setTimeout(resolve, PRESS_GUARD_MS));
  });

  function activeImageId(): string | null | undefined {
    const { tabs, activeId } = useTabsStore.getState();
    const chatId = tabs.find((tab) => tab.id === activeId)?.chatId ?? '';
    return useChatStore.getState().chats[chatId]?.imageId;
  }

  it('今の会話を替えずに新しいタブで開き、同じ画像ならアバターを増やさない', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(png())),
    );
    render(<ViewerImageActions file={outputFile('a.png', 'output')} />);
    const start = screen.getByRole('button', { name: LABEL });
    expect(start.title).toContain('ブラウザストレージに画像を保存します');
    fireEvent.click(start);
    await waitFor(() => expect(useTabsStore.getState().tabs).toHaveLength(2));
    const avatars = Object.values(useAvatarsStore.getState().avatars);
    expect(avatars.map((avatar) => avatar.name)).toEqual(['a']);
    expect(activeImageId()).toBe(avatars[0]?.id);
    expect(useTabsStore.getState().tabs.at(-1)?.chatId).toBe('now');

    await startChatWithAvatar(new File(['png'], 'b.png', { type: 'image/png' }));
    expect(useTabsStore.getState().tabs).toHaveLength(3);
    expect(Object.keys(useAvatarsStore.getState().avatars)).toHaveLength(1);
  });

  it('ワークフローを開いていないタブから始めても、そのタブを残す', async () => {
    useTabsStore.setState({
      tabs: [{ id: 'tab-1', kind: 'workflow', comfyUrl: '' }],
      activeId: 'tab-1',
    });
    await startChatWithAvatar(new File(['png'], 'c.png', { type: 'image/png' }));
    expect(
      useTabsStore
        .getState()
        .tabs.map((tab) => tab.kind)
        .sort(),
    ).toEqual(['chat', 'workflow']);
  });

  it('接続先から消えていたら、会話もアバターも作らない', async () => {
    const fetchMock = vi.fn(() => Promise.resolve(new Response(null, { status: 404 })));
    vi.stubGlobal('fetch', fetchMock);
    render(<ViewerImageActions file={outputFile('a.png', 'temp')} />);
    fireEvent.click(screen.getByRole('button', { name: LABEL }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    await waitFor(() =>
      expect(screen.getByRole('button', { name: LABEL }).hasAttribute('disabled')).toBe(false),
    );
    expect(useTabsStore.getState().tabs).toHaveLength(1);
    expect(useAvatarsStore.getState().avatars).toEqual({});
  });
});

describe('詳細の画像の枠', () => {
  it('temp の画像にはフローへ渡す・output に保存を出し、動画には出さない', () => {
    const { rerender } = render(
      <DetailImageFrame file={outputFile('c.png', 'temp')}>
        <img alt="c.png" />
      </DetailImageFrame>,
    );
    expect(screen.getByRole('button', { name: 'この画像でワークフローを実行' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'c.png を output フォルダに保存' })).toBeDefined();

    rerender(
      <DetailImageFrame file={outputFile('d.mp4', 'temp')}>
        <video />
      </DetailImageFrame>,
    );
    expect(screen.queryByRole('button', { name: 'この画像でワークフローを実行' })).toBeNull();
  });

  it('アイコンは画像に重ねず、画像の上の行に情報と並べて、いつも出す', () => {
    render(
      <DetailImageFrame file={outputFile('e.png', 'temp')} info={<p>情報</p>}>
        <img alt="e.png" />
      </DetailImageFrame>,
    );
    const run = screen.getByRole('button', { name: 'この画像でワークフローを実行' });
    const row = screen.getByText('情報').parentElement;
    expect(row?.contains(run)).toBe(true);
    expect(row?.contains(screen.getByAltText('e.png'))).toBe(false);
    expect(run.parentElement?.className).not.toContain('absolute');
    expect(run.className).not.toContain('opacity-0');
  });

  it('ビューワーではアイコンを指したときだけ出し、押せないときは薄くする', () => {
    render(<ViewerImageActions file={outputFile('f.png', 'temp')} />);
    const run = screen.getByRole('button', { name: 'この画像でワークフローを実行' });
    expect(run.className).toContain('opacity-0');
    expect(run.className).toContain('group-hover:disabled:opacity-40');
  });

  it('消えたと分かっている画像は、フローへ渡す・output に保存を押せない', () => {
    const file = outputFile('lost.png', 'temp');
    useImageFilesStore
      .of('')
      .getState()
      .noteRuns(BASE, [{ outputs: [file], finishedAt: 1 }]);
    useImageFilesStore.of('').getState().noteGone(BASE, file);
    render(
      <DetailImageFrame file={file}>
        <img alt="lost.png" />
      </DetailImageFrame>,
    );
    const run = screen.getByRole('button', { name: 'この画像でワークフローを実行' });
    const save = screen.getByRole('button', { name: 'lost.png を output フォルダに保存' });
    expect([
      run.hasAttribute('disabled') || run.getAttribute('aria-disabled') === 'true',
      save.hasAttribute('disabled'),
    ]).toEqual([true, true]);
    expect(save.className).toContain('disabled:opacity-40');
    expect(save.getAttribute('title')).toContain('ComfyUI から消えているため送れません');
  });
});
