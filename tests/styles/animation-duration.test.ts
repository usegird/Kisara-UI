import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { sourceFiles } from '../helpers/sources';

describe('出てくるときの動きの長さ', () => {
  it('animate-in と同じクラスの並びに、素の duration-* を置かない', () => {
    const offenders = sourceFiles('src').flatMap((path) => {
      const text = readFileSync(path, 'utf8');
      return [...text.matchAll(/['"`]([^'"`]*\banimate-in\b[^'"`]*)['"`]/gu)]
        .filter((match) => /(?<![\w-])duration-\d/u.test(match[1] ?? ''))
        .map(() => path);
    });
    expect(offenders).toEqual([]);
  });
});
