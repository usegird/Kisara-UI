import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { sourceFiles } from '../helpers/sources';

const NOT_ACTIONS = [
  'src/components/comfy/flow/SpanHandle.tsx',
  'src/components/ui/height-handle.tsx',
  'src/components/comfy/queue/TaskThumbnail.tsx',
];

const THUMBNAIL_HOVER = 'group-hover/thumb:opacity-100';

describe('指したときだけ出す操作', () => {
  it('隠しておくクラスの並びには、指で触れる端末での薄さがある', () => {
    const offenders = sourceFiles('src').flatMap((path) => {
      const file = path.replaceAll('\\', '/');
      if (NOT_ACTIONS.some((allowed) => file.endsWith(allowed))) return [];
      return [...readFileSync(path, 'utf8').matchAll(/(['"`])((?:(?!\1)[^])*?)\1/gu)]
        .map((match) => match[2] ?? '')
        .filter((classes) => /(?<![\w:-])opacity-0(?![\w-])/u.test(classes))
        .filter((classes) => /hover(?:\/\w+)?:opacity-100/u.test(classes))
        .filter((classes) => !classes.includes(THUMBNAIL_HOVER))
        .filter((classes) => !classes.includes('pointer-coarse:opacity-'))
        .map((classes) => `${file}: ${classes}`);
    });
    expect(offenders).toEqual([]);
  });
});
