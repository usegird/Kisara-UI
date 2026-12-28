import { describe, expect, it } from 'vitest';

import { readOpenedFile } from '@/graph/workflow-source';

import { exif, jpeg, webp } from '../helpers/exif';
import { png, textChunk } from '../helpers/png';

const WORKFLOW = { nodes: [], links: [] };

describe('開くファイルの中身', () => {
  it('JSON は本文を読む', () => {
    const bytes = new TextEncoder().encode(JSON.stringify(WORKFLOW));
    expect(readOpenedFile(bytes.buffer, new Map())).toEqual({ kind: 'workflow', source: WORKFLOW });
  });

  it('PNG は API Prompt（prompt）ではなく、埋め込みの workflow を読む', () => {
    const image = png(
      textChunk('prompt', '{"1":{}}'),
      textChunk('workflow', JSON.stringify(WORKFLOW)),
    );
    expect(readOpenedFile(image, new Map())).toEqual({ kind: 'workflow', source: WORKFLOW });
  });

  it('workflow が無く API Prompt（prompt）だけの PNG は、prompt から組み立てる', () => {
    const prompt = { '1': { class_type: 'Note', inputs: { text: 'memo' } } };
    const opened = readOpenedFile(png(textChunk('prompt', JSON.stringify(prompt))), new Map());

    expect(opened).toMatchObject({
      kind: 'workflow',
      source: { nodes: [{ id: 1, type: 'Note', widgets_values: ['memo'] }] },
    });
  });

  it('ワークフローを持たず文字の埋め込みだけの PNG は、画像として返す', () => {
    const text = 'a girl, Steps: 8';
    const opened = readOpenedFile(png(textChunk('parameters', text)), new Map());

    expect(opened.kind).toBe('image');
    expect(opened.kind === 'image' && opened.texts.get('parameters')).toBe(text);
  });

  describe.each([
    ['JPEG', jpeg],
    ['WebP', webp],
  ])('%s', (type, image) => {
    it.each([
      ['Make の workflow', { 0x010f: `workflow:${JSON.stringify(WORKFLOW)}`, 0x0110: 'prompt:{}' }],
      ['ImageDescription の Workflow', { 0x010e: `Workflow:${JSON.stringify(WORKFLOW)}` }],
    ])('EXIF の %s を読む', (_, texts) => {
      expect(readOpenedFile(image(exif(texts)), new Map())).toEqual({
        kind: 'workflow',
        source: WORKFLOW,
      });
    });

    it('EXIF に prompt だけがあれば、そこから組み立てる', () => {
      const prompt = { '1': { class_type: 'Note', inputs: { text: 'memo' } } };
      const texts = { 0x0110: `prompt:${JSON.stringify(prompt)}` };

      expect(readOpenedFile(image(exif(texts)), new Map())).toMatchObject({
        kind: 'workflow',
        source: { nodes: [{ id: 1, type: 'Note', widgets_values: ['memo'] }] },
      });
    });

    it('ワークフローが入っていなければ、画像の種類を挙げて断る', () => {
      const message = `この ${type} の画像にはワークフローが`;
      expect(() => readOpenedFile(image(), new Map())).toThrow(message);
      expect(() => readOpenedFile(image(exif({ 0x0110: 'Canon' })), new Map())).toThrow(message);
    });
  });

  it('GIF の画像は、開ける形式を挙げて断る', () => {
    const bytes = new TextEncoder().encode('GIF89a');
    expect(() => readOpenedFile(bytes.buffer, new Map())).toThrow('GIF の画像からは');
  });

  it('壊れた JSON は、JSON として読めないことと元の理由を挙げて断る', () => {
    const bytes = new TextEncoder().encode('{"nodes": [');
    expect(() => readOpenedFile(bytes.buffer, new Map())).toThrow(/JSON として読めません（.+）/);
  });

  it('埋め込みが 1 つも無い PNG は理由付きで断る', () => {
    expect(() => readOpenedFile(png(), new Map())).toThrow('ワークフローも埋め込みの文字も');
  });
});
