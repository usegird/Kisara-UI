import { describe, expect, it } from 'vitest';

import { decodeText, isPdfFile, readAttachedText, TEXT_FILE_MAX_CHARS } from '@/lib/text-attach';

const SHIFT_JIS = [0x93, 0xfa, 0x96, 0x7b];
const UTF_16 = [0xff, 0xfe, 0xe5, 0x65];

describe('文字のファイルの読み込み', () => {
  it('UTF-8・Shift_JIS・印のある UTF-16 を読む', () => {
    expect(decodeText(new TextEncoder().encode('日本'))).toBe('日本');
    expect(decodeText(new Uint8Array(SHIFT_JIS))).toBe('日本');
    expect(decodeText(new Uint8Array(UTF_16))).toBe('日');
  });

  it('改行を LF に揃え、NUL を含むファイルは読まない', () => {
    expect(decodeText(new TextEncoder().encode('a\r\nb\rc'))).toBe('a\nb\nc');
    expect(decodeText(new Uint8Array([0x89, 0x50, 0x00, 0x01]))).toBeNull();
  });

  it('PDF は拡張子によらず、先頭の印だけで見分ける', async () => {
    expect(await isPdfFile(new File(['%PDF-1.4\n1 0 obj'], 'a.txt'))).toBe(true);
    expect(await isPdfFile(new File(['先頭に %PDF- がある'], 'a.pdf'))).toBe(false);
    expect(await isPdfFile(new File([''], 'b.pdf'))).toBe(false);
  });

  it('空のファイルと、文字が多すぎるファイルは理由を返す', async () => {
    expect(await readAttachedText(new File([' \n'], 'a.txt'))).toEqual({ kind: 'unreadable' });
    const long = new File(['a'.repeat(TEXT_FILE_MAX_CHARS + 1)], 'b.txt');
    expect(await readAttachedText(long)).toEqual({ kind: 'too-large' });
  });
});
