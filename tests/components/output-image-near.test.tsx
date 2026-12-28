// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { OutputImage } from '@/components/comfy/queue/OutputImage';
import { useConnectionStore } from '@/store/use-connection-store';
import { useOutputImagesStore } from '@/store/use-output-images-store';

const fetchOutputImage = vi.hoisted(() =>
  vi.fn<() => Promise<{ blob: Blob; modifiedAt: number | null }>>(),
);
vi.mock('@/comfy/queue', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/comfy/queue')>()),
  fetchOutputImage,
}));

type Notify = (entries: { isIntersecting: boolean }[]) => void;
let observers: { notify: Notify; disconnected: boolean }[] = [];

beforeEach(() => {
  observers = [];
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      readonly #entry: { notify: Notify; disconnected: boolean };
      constructor(notify: Notify) {
        this.#entry = { notify, disconnected: false };
        observers.push(this.#entry);
      }
      observe(): void {}
      disconnect(): void {
        this.#entry.disconnected = true;
      }
    },
  );
  URL.createObjectURL = vi.fn(() => 'blob:1');
  useConnectionStore.of('').setState({ status: 'connected' });
  useOutputImagesStore.setState({ images: new Map() });
  fetchOutputImage.mockReset();
  fetchOutputImage.mockResolvedValue({ blob: new Blob(['x']), modifiedAt: null });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  useConnectionStore.of('').setState({ status: 'disconnected' });
});

const file = { filename: 'a.png', subfolder: '', type: 'output' as const };

describe('画面に近づいてから取る', () => {
  it('近づくまでは取りに行かず、近づいたら取り、見張りを外す', async () => {
    render(<OutputImage file={file} baseUrl="http://comfy" />);
    await waitFor(() => expect(observers).toHaveLength(1));
    expect(fetchOutputImage).not.toHaveBeenCalled();

    act(() => observers[0]?.notify([{ isIntersecting: true }]));
    await waitFor(() => expect(fetchOutputImage).toHaveBeenCalledTimes(1));
    expect(observers.every((observer) => observer.disconnected)).toBe(true);
  });

  it('動画は写さずに `/view` を直に指し、音を消した最初のコマを出す', async () => {
    const video = { ...file, filename: 'clip_00001-audio.mp4' };
    const { container } = render(<OutputImage file={video} baseUrl="http://comfy" />);
    await waitFor(() => expect(observers).toHaveLength(1));
    act(() => observers[0]?.notify([{ isIntersecting: true }]));

    const element = await waitFor(() => {
      const found = container.querySelector('video');
      if (found === null) throw new Error('no video');
      return found;
    });
    expect(element.getAttribute('src')).toMatch(/\/view\?.*clip_00001-audio\.mp4.*#t=/u);
    expect(element.muted).toBe(true);
    expect(fetchOutputImage).not.toHaveBeenCalled();
  });

  it('詳細の動画は押すとその場で再生の操作を付けて再生し、一覧の小さな枠は押せない', async () => {
    const video = { ...file, filename: 'clip_00001-audio.mp4' };
    const detail = render(<OutputImage file={video} baseUrl="http://comfy" playable />);
    await waitFor(() => expect(observers).toHaveLength(1));
    act(() => observers[0]?.notify([{ isIntersecting: true }]));

    const play = await screen.findByRole('button', { name: 'clip_00001-audio.mp4 を再生' });
    fireEvent.click(play);
    const element = detail.container.querySelector('video');
    expect([element?.controls, element?.autoplay, element?.loop]).toEqual([true, true, true]);
    expect(element?.getAttribute('src')).not.toContain('#t=');
    detail.unmount();

    render(<OutputImage file={video} baseUrl="http://comfy" />);
    await waitFor(() => expect(observers).toHaveLength(2));
    act(() => observers[1]?.notify([{ isIntersecting: true }]));
    await waitFor(() => expect(document.querySelector('video')).not.toBeNull());
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('近づく前に外しても見張りを残さない（付けては外すのを繰り返しても）', () => {
    for (let round = 0; round < 3; round += 1) {
      render(<OutputImage file={file} baseUrl="http://comfy" />);
      cleanup();
    }
    expect(observers).toHaveLength(3);
    expect(observers.every((observer) => observer.disconnected)).toBe(true);
    expect(fetchOutputImage).not.toHaveBeenCalled();
  });
});
