import { afterEach, describe, expect, it, vi } from 'vitest';

import { readAttachedImage } from '@/lib/image-attach';

const EDGE = 16_000;

function imageElement(opens: boolean) {
  return class {
    naturalWidth = EDGE;
    naturalHeight = EDGE;
    onload: () => void = () => undefined;
    onerror: () => void = () => undefined;
    set src(_url: string) {
      queueMicrotask(() => (opens ? this.onload() : this.onerror()));
    }
  };
}

afterEach(() => vi.unstubAllGlobals());

describe('添えたファイルが画像か', () => {
  const read = (opens: boolean, file: File) => {
    vi.stubGlobal('createImageBitmap', vi.fn());
    vi.stubGlobal('Image', imageElement(opens));
    return readAttachedImage(file);
  };

  it('種類の情報が無くても、画像として開ければ画像', async () => {
    expect(await read(true, new File(['x'], 'photo'))).toEqual({ kind: 'too-many-pixels' });
  });

  it('種類の情報が画像でも、開けなければ画像でない', async () => {
    expect(await read(false, new File(['x'], 'a.png', { type: 'image/png' }))).toBeNull();
  });
});
