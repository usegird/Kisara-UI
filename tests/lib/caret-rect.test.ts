// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';

import { createTextMirror } from '@/lib/caret-rect';

function fieldSized(offsetWidth: number, clientWidth: number): HTMLTextAreaElement {
  const field = document.createElement('textarea');
  field.style.paddingRight = '4px';
  field.style.borderLeftWidth = '1px';
  field.style.borderRightWidth = '1px';
  field.style.borderStyle = 'solid';
  Object.defineProperty(field, 'offsetWidth', { value: offsetWidth });
  Object.defineProperty(field, 'clientWidth', { value: clientWidth });
  document.body.append(field);
  return field;
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('欄の写し', () => {
  it('送りのバーが出ていれば、その幅を右の余白に足す', () => {
    expect(createTextMirror(fieldSized(200, 183)).style.paddingRight).toBe('19px');
  });

  it('送りのバーが無ければ、欄の余白のまま', () => {
    expect(createTextMirror(fieldSized(200, 198)).style.paddingRight).toBe('4px');
  });

  it('欄の列の倍率を写しにも掛け、置く位置は倍率で割る', () => {
    const field = fieldSized(200, 198);
    Object.defineProperty(field, 'currentCSSZoom', { value: 1.5 });
    field.getBoundingClientRect = () => new DOMRect(300, 90, 300, 60);

    const mirror = createTextMirror(field);
    expect(mirror.style.zoom).toBe('1.5');
    expect(mirror.style.left).toBe('200px');
    expect(mirror.style.top).toBe('60px');
  });
});
