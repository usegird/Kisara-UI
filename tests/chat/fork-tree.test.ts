import { describe, expect, it } from 'vitest';

import { changeOnDetach, changesOnRemove, forkRows, type ForkMeta } from '@/chat/fork-tree';
import { arrangeChats } from '@/chat/meta';

function meta(id: string, updatedAt: number, forkedFrom?: string): ForkMeta {
  return { id, updatedAt, forkedFrom };
}

function outline(items: readonly ForkMeta[]): string[] {
  return forkRows(items).map((row) => `${row.depth}:${row.item.id}`);
}

const FAMILY = [
  meta('root', 10),
  meta('old', 20, 'root'),
  meta('new', 30, 'root'),
  meta('grand', 90, 'old'),
  meta('other', 50),
];

describe('並び', () => {
  it('孫の更新で、子も大元もまとまりごと上がる', () => {
    expect(outline(FAMILY)).toEqual(['0:root', '1:old', '2:grand', '1:new', '0:other']);
  });

  it('3 段目より深いフォークは 2 段目に揃える', () => {
    const chain = [meta('a', 1), meta('b', 1, 'a'), meta('c', 1, 'b'), meta('d', 1, 'c')];
    expect(outline(chain)).toEqual(['0:a', '1:b', '2:c', '2:d']);
  });

  it('元が一覧に無い会話は字下げしない', () => {
    expect(outline([meta('a', 1, 'gone')])).toEqual(['0:a']);
  });

  it('輪になっていても、どの会話も落とさず止まる', () => {
    const ring = [meta('a', 1, 'b'), meta('b', 2, 'a'), meta('self', 3, 'self')];
    expect(outline(ring)).toEqual(['0:self', '0:a', '1:b']);
  });

  it('時期の区切りで、まとまりを分けない', () => {
    const now = new Date(2026, 0, 1, 9, 0, 1).getTime();
    const yearAgo = new Date(2025, 0, 1, 9, 0, 1).getTime();
    const full = { name: '', head: '', size: 0, createdAt: 0 };
    const groups = arrangeChats(
      [
        { ...full, id: 'root', updatedAt: yearAgo },
        { ...full, id: 'fork', updatedAt: now, forkedFrom: 'root' },
      ],
      'recent',
      now,
    );
    expect(groups.map((group) => [group.period, group.items.length])).toEqual([['today', 2]]);
  });
});

function afterRemove(items: readonly ForkMeta[], id: string): ForkMeta[] {
  const changes = new Map(changesOnRemove(items, id).map((change) => [change.id, change]));
  return items
    .filter((item) => item.id !== id)
    .map((item) => ({ ...item, ...changes.get(item.id) }));
}

describe('消す', () => {
  it('途中を消すと、直下の会話を消す会話の元へ付け替え、時刻は変えない', () => {
    expect(changesOnRemove(FAMILY, 'old')).toEqual([
      { id: 'grand', forkedFrom: 'root', updatedAt: 90 },
    ]);
    expect(outline(afterRemove(FAMILY, 'old'))).toEqual(['0:root', '1:grand', '1:new', '0:other']);
  });

  it('大元を消すと、消す前の順のまま、まとまりのあった場所に残る', () => {
    expect(outline(afterRemove(FAMILY, 'root'))).toEqual(['0:old', '1:grand', '0:new', '0:other']);
  });

  it('フォークの無い会話を消しても、ほかを変えない', () => {
    expect(changesOnRemove(FAMILY, 'other')).toEqual([]);
  });
});

describe('切り離す', () => {
  it('元を外してまとまりの時刻に揃え、その下のフォークは付いたままにする', () => {
    const change = changeOnDetach(FAMILY, 'new');
    expect(change).toEqual({ id: 'new', forkedFrom: undefined, updatedAt: 89 });
    const items = FAMILY.map((item) => (item.id === 'new' ? { ...item, ...change } : item));
    expect(outline(items)).toEqual(['0:root', '1:old', '2:grand', '0:new', '0:other']);
    expect(changeOnDetach(FAMILY, 'old')?.updatedAt).toBe(89);
  });

  it('元の無い会話は変えない', () => {
    expect(changeOnDetach(FAMILY, 'root')).toBeNull();
  });
});
