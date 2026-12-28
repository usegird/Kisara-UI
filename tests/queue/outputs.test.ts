import { describe, expect, it } from 'vitest';

import { isImageFile, mediaOf, pickImage, pickMedia } from '@/queue/outputs';

describe('画像の選び方', () => {
  it('画像かどうかを拡張子で見る', () => {
    expect(isImageFile({ filename: 'a.png', subfolder: '', type: 'output' })).toBe(true);
    expect(isImageFile({ filename: 'a.mp4', subfolder: '', type: 'output' })).toBe(false);
  });

  it('見せる結果は画像と動画を新しい順に並べ、埋め込みの読み先は画像だけから選ぶ', () => {
    const png = { filename: 'meta.png', subfolder: '', type: 'output' };
    const video = { filename: 'clip-audio.mp4', subfolder: '', type: 'output' };
    const text = { filename: 'a.txt', subfolder: '', type: 'output' };

    expect(mediaOf([png, text, video])).toEqual([video, png]);
    expect(pickMedia([png, video])).toBe(video);
    expect(pickImage([png, video])).toBe(png);
  });

  it('temp より output を優先する', () => {
    const temp = { filename: 'p.png', subfolder: '', type: 'temp' };
    const output = { filename: 's.png', subfolder: '', type: 'output' };

    expect(pickImage([temp, output])).toBe(output);
  });
});
