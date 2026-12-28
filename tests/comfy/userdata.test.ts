import { describe, expect, it, vi } from 'vitest';

import type { FetchLike } from '@/comfy/client';
import { listUserdataPaths } from '@/comfy/userdata';

const base = 'http://127.0.0.1:8188';

describe('ユーザーフォルダの一覧', () => {
  it('ファイルの経路を返し、フォルダが無ければ空', async () => {
    const found = vi
      .fn<FetchLike>()
      .mockResolvedValue(Response.json([{ path: 'a/b.json' }, 'c.json']));
    await expect(listUserdataPaths(base, 'kisara/notes', { fetchImpl: found })).resolves.toEqual([
      'a/b.json',
      'c.json',
    ]);
    const missing = vi.fn<FetchLike>().mockResolvedValue(new Response('', { status: 404 }));
    await expect(listUserdataPaths(base, 'kisara/notes', { fetchImpl: missing })).resolves.toEqual(
      [],
    );
  });

  it('応答が配列でなければ、空にせず読めない応答として投げる', async () => {
    const odd = vi.fn<FetchLike>().mockResolvedValue(Response.json({ files: [] }));
    await expect(listUserdataPaths(base, 'kisara/notes', { fetchImpl: odd })).rejects.toMatchObject(
      {
        kind: 'parse',
      },
    );
  });
});
