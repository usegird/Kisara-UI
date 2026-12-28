import { describe, expect, it } from 'vitest';

import { readExifTexts } from '@/lib/exif-text';

import { exif, jpeg, webp } from '../helpers/exif';

const TEXTS = { 0x010e: 'Workflow:{"a":"猫"}', 0x010f: 'Prompt:{}', 0x0110: 'Canon' };

describe('EXIF の文字', () => {
  it.each([
    ['JPEG・ビッグエンディアン', jpeg(exif(TEXTS))],
    ['JPEG・リトルエンディアン', jpeg(exif(TEXTS, true))],
    ['WebP・ビッグエンディアン', webp(exif(TEXTS))],
    ['WebP・リトルエンディアン', webp(exif(TEXTS, true))],
  ])('%s: `名前:本文` の形だけを、小文字の名前で読む', (_, image) => {
    expect([...readExifTexts(image)]).toEqual([
      ['workflow', '{"a":"猫"}'],
      ['prompt', '{}'],
    ]);
  });

  it('WebP の EXIF に印（Exif）が付いていても読む', () => {
    const marked = [...new TextEncoder().encode('Exif\0\0'), ...exif(TEXTS)];
    expect(readExifTexts(webp(marked)).get('prompt')).toBe('{}');
  });

  it('EXIF の無い画像・画像でないものは空', () => {
    expect(readExifTexts(jpeg()).size).toBe(0);
    expect(readExifTexts(webp()).size).toBe(0);
    expect(readExifTexts(new ArrayBuffer(0)).size).toBe(0);
  });

  it.each([
    ['JPEG', jpeg(exif(TEXTS))],
    ['WebP', webp(exif(TEXTS))],
  ])('%s: どこで途切れていても落ちない', (_, image) => {
    for (let length = 0; length < image.byteLength; length += 1) {
      expect(() => readExifTexts(image.slice(0, length))).not.toThrow();
    }
  });

  it('長さの欄が壊れていても止まる', () => {
    const image = Uint8Array.of(0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0);
    expect(readExifTexts(image.buffer).size).toBe(0);
  });
});
