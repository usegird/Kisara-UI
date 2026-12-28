// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { OutputFileInfo } from '@/components/comfy/queue/OutputFileInfo';
import { outputViewUrl, useOutputImagesStore } from '@/store/use-output-images-store';

import { outputFile } from '../helpers/queue';

const BASE_URL = 'http://comfy.test';

afterEach(() => {
  cleanup();
  useOutputImagesStore.setState({ images: new Map() });
});

describe('出力物の情報', () => {
  it('縦横・形式・手元に写した大きさ・一時かを並べる', () => {
    const file = outputFile('ComfyUI_00001_.webp', 'temp');
    const url = outputViewUrl(BASE_URL, file) ?? '';
    useOutputImagesStore.setState({
      images: new Map([[url, { src: 'blob:1', bytes: 3_250_000, order: 0, modifiedAt: null }]]),
    });
    render(
      <OutputFileInfo
        file={file}
        baseUrl={BASE_URL}
        producer="#12 保存"
        size={{ width: 2048, height: 1024 }}
      />,
    );

    const text = screen.getByLabelText('出力物の情報').textContent ?? '';
    for (const part of ['#12 保存', '2048×1024', 'WEBP', '3.1 MB', '一時（temp）']) {
      expect(text).toContain(part);
    }
  });

  it('読み込む前・写していない・出したノードが分からないときは、その分を出さない', () => {
    render(<OutputFileInfo file={outputFile('a.png', 'output')} baseUrl={BASE_URL} size={null} />);
    expect(screen.getByLabelText('出力物の情報').textContent).toBe('PNG');
  });
});
