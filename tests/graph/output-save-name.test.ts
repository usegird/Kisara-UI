import { describe, expect, it } from 'vitest';

import { outputSaveName } from '@/graph/output-save-name';

const NOW = new Date(2026, 1, 1, 9, 1, 1);
const CONTEXT = { now: NOW, session: '夜景' };

describe('output に保存する名前', () => {
  it('既定は extras に 日付_セッション名_00001_.拡張子（空の書式も既定）', () => {
    expect(outputSaveName('', 'ComfyUI_temp_abc_00003_.png', CONTEXT, [])).toEqual({
      subfolder: 'extras',
      filename: '2026-02-01_夜景_00001_.png',
    });
  });

  it('セッション名が空なら、残ったつなぎの記号を落とす', () => {
    const target = outputSaveName('', 'a.png', { now: NOW, session: '' }, []);
    expect(target.filename).toBe('2026-02-01_00001_.png');
  });

  it('同じフォルダ・同じ頭の知っている最大の番号の次を付け、ほかのフォルダの番号は見ない', () => {
    const known = [
      { subfolder: 'extras', filename: '2026-02-01_夜景_00004_.png' },
      { subfolder: 'extras', filename: 'Other_00009_.png' },
      { subfolder: 'old', filename: '2026-02-01_夜景_00020_.png' },
    ];
    expect(outputSaveName('', 'a.webp', CONTEXT, known).filename).toBe(
      '2026-02-01_夜景_00005_.webp',
    );
  });

  it('親へ上がる段と使えない記号は入れない', () => {
    expect(outputSaveName('../keep/%session%', 'shot.jpg', CONTEXT, [])).toEqual({
      subfolder: 'keep',
      filename: '夜景_00001_.jpg',
    });
    expect(outputSaveName('a:b/c*d', 'x.png', CONTEXT, []).subfolder).toBe('a_b');
  });
});
