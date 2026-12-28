import { describe, expect, it } from 'vitest';

import { svgDataUrl } from '@/lib/svg-url';

describe('SVG のデータ URL', () => {
  it('宣言や注釈が前にあっても SVG とみなし、中身を変えずに入れる', () => {
    const code = '<?xml version="1.0"?>\n<!-- 100% #1 -->\n<svg width="1"><text>日本</text></svg>';
    const url = svgDataUrl(code) ?? '';
    expect(decodeURIComponent(url.replace('data:image/svg+xml,', ''))).toBe(code);
  });

  it('SVG を例に載せた文書や、ほかの文字は SVG とみなさない', () => {
    expect(svgDataUrl('# 書き方\n<svg></svg>')).toBeNull();
    expect(svgDataUrl('<svgs></svgs>')).toBeNull();
    expect(svgDataUrl('')).toBeNull();
  });
});
