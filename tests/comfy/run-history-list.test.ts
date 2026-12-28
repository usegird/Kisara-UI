import { describe, expect, it } from 'vitest';

import type { FetchLike } from '@/comfy/client';
import { imageFileListName, listRunHistoryFiles } from '@/comfy/run-history';

describe('記録のファイルの一覧', () => {
  it('画像ファイルのリストは記録のファイルとして並べない', async () => {
    const names = ['abc123.json', 'files_temp.json', 'files_output.json', 'files_input.json'];
    const fetchImpl: FetchLike = () =>
      Promise.resolve(new Response(JSON.stringify(names.map((path) => ({ path, modified: 1 })))));
    const entries = await listRunHistoryFiles('http://comfy', { fetchImpl });
    expect(entries.map((entry) => entry.name)).toEqual(['abc123.json']);
    expect(imageFileListName('temp')).toBe('files_temp.json');
  });
});
