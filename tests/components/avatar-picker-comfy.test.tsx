// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AvatarPickerDialog } from '@/components/llm/dialogs/AvatarPickerDialog';
import { DialogTrigger } from '@/components/ui/dialog';
import { ComfyTargetContext } from '@/hooks/comfy/use-comfy-target';
import { memoryTable } from '@/store/persist/chat-repo';
import { installAvatarTable, useAvatarsStore } from '@/store/use-avatars-store';
import { useConnectionStore } from '@/store/use-connection-store';
import { useDefinitionsStore } from '@/store/use-definitions-store';
import { forgetImageFiles, useImageFilesStore } from '@/store/use-image-files-store';
import { useSettingsStore } from '@/store/use-settings-store';

import { connectComfy } from '../helpers/connection';
import { definition, definitionMap, widget } from '../helpers/definitions';

vi.mock('@/lib/digest', async (original) => ({
  ...(await original<typeof import('@/lib/digest')>()),
  sha256Hex: () => Promise.resolve('hash-of-comfy'),
}));

const BASE = 'http://127.0.0.1:8188';

let viewResponse: () => Response;

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  URL.createObjectURL = vi.fn(() => 'blob:x');
  installAvatarTable(memoryTable());
  forgetImageFiles();
  useAvatarsStore.setState({
    avatars: {
      z1: { id: 'z1', name: 'Zed', image: new Blob(['z']), hash: 'z1', createdAt: 0 },
    },
    loaded: true,
  });
  useSettingsStore.setState({ dialogPanePins: { 'avatar-picker:directory': true } });
  const image = { ...widget('image', 'COMBO', { image_upload: true }), options: ['a.png'] };
  useDefinitionsStore
    .of('')
    .setState({ status: 'ready', definitions: definitionMap(definition('Loader', [image])) });
  useImageFilesStore.of('').getState().noteUpload(BASE, 'b.png [output]', 1);
  viewResponse = () => new Response(new Blob(['png'], { type: 'image/png' }));
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) =>
      Promise.resolve(url.includes('/view?') ? viewResponse() : new Response('', { status: 404 })),
    ),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  installAvatarTable(null);
  useSettingsStore.setState({ dialogLayouts: {}, dialogPanePins: {} });
  useConnectionStore.of('').setState({ status: 'disconnected' });
  useDefinitionsStore.of('').getState().clear();
});

async function open(): Promise<{ dialog: HTMLElement; onPlace: ReturnType<typeof vi.fn> }> {
  const onPlace = vi.fn();
  render(
    <ComfyTargetContext value={BASE}>
      <AvatarPickerDialog
        trigger={<DialogTrigger>開く</DialogTrigger>}
        value=""
        onPlace={onPlace}
      />
    </ComfyTargetContext>,
  );
  fireEvent.click(screen.getByRole('button', { name: '開く' }));
  return { dialog: await screen.findByRole('dialog'), onPlace };
}

function cardTitles(dialog: HTMLElement): (string | null)[] {
  return ['なし', 'Zed', 'input/a.png', 'output/b.png']
    .flatMap((title) => within(dialog).queryAllByTitle(title))
    .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_PRECEDING ? 1 : -1))
    .map((card) => card.getAttribute('title'));
}

const avatarNames = (): string[] =>
  Object.values(useAvatarsStore.getState().avatars).map(({ name }) => name);

describe('接続先の画像を並べる', () => {
  it('ブラウザのアバターを先に、接続先の画像を後に並べ、フォルダで絞れる', async () => {
    connectComfy({}, BASE);
    const { dialog } = await open();
    expect(cardTitles(dialog)).toEqual(['なし', 'Zed', 'input/a.png', 'output/b.png']);
    useSettingsStore.setState({ imageSortAscending: false });
    await waitFor(() =>
      expect(cardTitles(dialog)).toEqual(['なし', 'Zed', 'output/b.png', 'input/a.png']),
    );
    useSettingsStore.setState({ imageSortAscending: true });

    fireEvent.click(within(dialog).getByRole('button', { name: /^output/u }));
    expect(cardTitles(dialog)).toEqual(['なし', 'output/b.png']);
    fireEvent.click(within(dialog).getByRole('button', { name: /^ブラウザ/u }));
    expect(cardTitles(dialog)).toEqual(['なし', 'Zed']);
  });

  it('接続先の画像には、名前の変更・表情・削除を出さない', async () => {
    connectComfy({}, BASE);
    const { dialog } = await open();
    expect(within(dialog).queryByRole('button', { name: 'a.png の名前を変える' })).toBeNull();
    expect(within(dialog).queryByRole('button', { name: 'a.png の表情を編集' })).toBeNull();
    fireEvent.click(within(dialog).getByTitle('input/a.png'));
    expect(within(dialog).getByRole('button', { name: '画像を消す' })).toHaveProperty(
      'disabled',
      true,
    );
  });

  it('つないでいなければ、ブラウザのアバターだけを並べる', async () => {
    const { dialog } = await open();
    expect(cardTitles(dialog)).toEqual(['なし', 'Zed']);
  });
});

describe('接続先の画像を決定する', () => {
  it('決定するまで足さず、決定したら表に足してその id を返す', async () => {
    connectComfy({}, BASE);
    const { dialog, onPlace } = await open();
    fireEvent.click(within(dialog).getByTitle('input/a.png'));
    expect(avatarNames()).toEqual(['Zed']);
    fireEvent.click(within(dialog).getByRole('button', { name: '画像を決定' }));
    await waitFor(() => expect(onPlace).toHaveBeenCalledTimes(1));
    const added = Object.values(useAvatarsStore.getState().avatars).find(({ id }) => id !== 'z1');
    expect(added?.name).toBe('a');
    expect(onPlace).toHaveBeenCalledWith(added?.id);
  });

  it('読めなければ足さず、閉じずに理由を出す', async () => {
    connectComfy({}, BASE);
    viewResponse = () => new Response('', { status: 500 });
    const { dialog, onPlace } = await open();
    fireEvent.doubleClick(within(dialog).getByTitle('output/b.png'));
    expect(await within(dialog).findByText(/^画像を読み込めませんでした/u)).toBeDefined();
    expect(onPlace).not.toHaveBeenCalled();
    expect(avatarNames()).toEqual(['Zed']);
  });
});
