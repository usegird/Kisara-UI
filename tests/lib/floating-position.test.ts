import { describe, expect, it } from 'vitest';

import { floatingInside, moveFloating, normalizeFloatingPosition } from '@/lib/floating-position';

const PANEL = { width: 200, height: 40 };

describe('はみ出した置き場所を内側へ移す', () => {
  it('入れ物の外なら、はみ出さない所まで寄せる', () => {
    const container = { width: 800, height: 600 };
    expect(floatingInside({ left: 1500, bottom: 900 }, PANEL, container)).toEqual({
      left: 600,
      bottom: 560,
    });
  });

  it('内側なら同じ物を返す（書き直さない）', () => {
    const position = { left: 100, bottom: 20 };
    expect(floatingInside(position, PANEL, { width: 800, height: 600 })).toBe(position);
  });

  it('入れ物が枠より小さければ左下に寄せる', () => {
    expect(floatingInside({ left: 50, bottom: 50 }, PANEL, { width: 150, height: 30 })).toEqual({
      left: 0,
      bottom: 0,
    });
  });
});

describe('浮かせた枠の置き場所', () => {
  it('右と下へ動かすと、左端からは離れ、下端には近づく', () => {
    expect(moveFloating({ left: 10, bottom: 50 }, 20, 30)).toEqual({ left: 30, bottom: 20 });
  });

  it('枠の外（負の距離）には出さない', () => {
    expect(moveFloating({ left: 10, bottom: 10 }, -50, 50)).toEqual({ left: 0, bottom: 0 });
  });

  it('壊れた保存値は指定なしに落とす', () => {
    expect(normalizeFloatingPosition({ left: 'x', bottom: 1 })).toBeNull();
    expect(normalizeFloatingPosition(null)).toBeNull();
    expect(normalizeFloatingPosition({ left: 12.4, bottom: -3 })).toEqual({ left: 12, bottom: 0 });
  });
});
