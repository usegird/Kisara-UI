import { describe, expect, it } from 'vitest';

import { taskPaneBandOf } from '@/components/comfy/dialogs/task-pane-band';

import { edgeRect as rect, rectsOf as rects } from '../helpers/anchors';

describe('テンプレートの選択の上端と下端', () => {
  it('右の列の中身の欄の上端・高さ・右端と、一覧のペインの左端を使う', () => {
    expect(taskPaneBandOf(rects({ side: rect(1021, 41, 1279, 781) }))).toEqual({
      top: 41,
      height: 740,
      left: 'var(--spacing-column-gutter)',
      width: 'calc(1279px - var(--spacing-column-gutter))',
    });
  });

  it('中身の欄を測れていない・幅が無いときは決めない', () => {
    expect(taskPaneBandOf(rects({}))).toBeNull();
    expect(taskPaneBandOf(rects({ side: rect(1279, 41, 1279, 781) }))).toBeNull();
  });
});
