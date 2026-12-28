import { describe, expect, it } from 'vitest';

import type { OwnLorebook } from '@/chat/lore';
import {
  dialogBooksOf,
  entryTitle,
  movedBookDialog,
  placedBook,
  toggledBookEntry,
  withBookDialog,
} from '@/chat/outline';
import { importedBookName, isReservedBookName } from '@/chat/reserved-book';

import { outlineBook } from '../helpers/llm';

const book = (id: string, dialog?: OwnLorebook['dialog']): OwnLorebook => {
  const { dialog: shown, ...base } = outlineBook(['One', 'Two'], 0);
  void shown;
  return { ...base, id, name: id, ...(dialog === undefined ? {} : { dialog }) };
};

describe('辞書のダイアログ', () => {
  it('出すと置き場は右から、隠すと持たない。出している辞書だけを並びの順に返す', () => {
    const shown = withBookDialog([book('a'), book('b')], 'b', true);
    expect(shown[1]?.dialog).toEqual({ place: 'right' });
    expect(dialogBooksOf({ lorebooks: shown }).map((item) => item.id)).toEqual(['b']);
    expect(withBookDialog(shown, 'b', false)[1]?.dialog).toBeUndefined();
  });

  it('題はコメント、空なら本文の 1 行目。トリガーワードは題にしない', () => {
    expect(entryTitle({ comment: ' Title ', content: 'Body' })).toBe('Title');
    expect(entryTitle({ comment: '', content: '\nFirst\nSecond' })).toBe('First');
  });

  it('1 項目の有効だけを切り替え、辞書か項目が無ければ替えない', () => {
    const books = [book('a')];
    const toggled = toggledBookEntry(books, 'a', 1);
    expect(toggled?.[0]?.entries.map((entry) => entry.enabled)).toEqual([true, true]);
    expect(toggledBookEntry(books, 'a', 2)).toBeNull();
    expect(toggledBookEntry(books, 'z', 0)).toBeNull();
  });

  it('置き場は辞書ごと。ほかの辞書の上・下へ移すと置き場を揃えて並びを入れ替える', () => {
    const books = [book('a', { place: 'left' }), book('b', { place: 'right' }), book('c')];
    expect(placedBook(books, 'a', 'top')[0]?.dialog).toEqual({ place: 'top' });
    const moved = movedBookDialog(books, 'a', 'b', false);
    expect(moved.map((item) => item.id)).toEqual(['b', 'a', 'c']);
    expect(moved[1]?.dialog).toEqual({ place: 'right' });
    expect(movedBookDialog(books, 'b', 'a', true).map((item) => item.id)).toEqual(['b', 'a', 'c']);
    expect(movedBookDialog(books, 'a', 'c', true)).toBe(books);
  });
});

describe('予約の辞書の名前', () => {
  it('# で始まる名前を予約とし、取り込んだ辞書の名前からは先頭の # を外す', () => {
    expect(isReservedBookName('#memory')).toBe(true);
    expect(isReservedBookName(' # one')).toBe(true);
    expect(isReservedBookName('C#')).toBe(false);
    expect(importedBookName('##outline')).toBe('outline');
    expect(importedBookName('World')).toBe('World');
  });
});
