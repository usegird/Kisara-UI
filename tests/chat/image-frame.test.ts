import { describe, expect, it } from 'vitest';

import { CHAT_IMAGE_SIZE, parseImageFrame, sameImageFrame } from '@/chat/image-frame';

describe('画像の枠を読み戻す', () => {
  it('物でなければ持たない。項目ごとに範囲へ収め、読めない値は既定にする', () => {
    expect(parseImageFrame(undefined)).toBeNull();
    expect(parseImageFrame({ width: 9999, height: 'a', focusX: -5, focusY: 12.34 })).toEqual({
      width: CHAT_IMAGE_SIZE.max,
      height: CHAT_IMAGE_SIZE.height,
      focusX: 0,
      focusY: 12.3,
    });
  });

  it('4 つの値がすべて同じときだけ同じとみなす', () => {
    const frame = { width: 300, height: 400, focusX: 50, focusY: 50 };
    expect(sameImageFrame(frame, { ...frame })).toBe(true);
    expect(sameImageFrame(frame, { ...frame, focusY: 51 })).toBe(false);
  });
});
