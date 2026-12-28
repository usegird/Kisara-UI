// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DictionaryDialog } from '@/components/llm/dictionary/DictionaryDialog';
import { FULL_DIALOG_QUERY } from '@/lib/media-query';

import { stubMediaQuery } from '../helpers/dom';
import { loreEntry } from '../helpers/llm';

afterEach(() => {
  cleanup();
});

describe('項目を足す', () => {
  it('一覧の末尾のボタンで、空の項目を末尾に足して開く。列は発動率が追加先の左', () => {
    const onSave = vi.fn();
    render(
      <DictionaryDialog
        dictionary={{
          id: 'd1',
          name: 'D',
          entries: [loreEntry({ keys: ['alpha'] })],
          createdAt: 0,
          updatedAt: 0,
        }}
        onSave={onSave}
        onRemove={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    const add = screen.getByRole('button', { name: '追加' });
    expect(add.closest('ul')).not.toBeNull();
    fireEvent.click(add);

    const titles = screen.getAllByRole('textbox', { name: 'タイトル' });
    expect(titles).toHaveLength(2);
    expect(screen.queryByRole('textbox', { name: 'トリガーワード' })).toBeNull();
    expect(screen.queryByRole('textbox', { name: '追加内容' })).toBeNull();

    const row = titles[1]?.closest('li');
    const probability = row?.querySelector('[aria-label="発動率"]');
    const placement = row?.querySelector('[aria-label="追加先"]');
    expect(probability?.nextElementSibling).toBe(placement);
  });
});

describe('トリガー検索範囲', () => {
  it('既定は 2。変えて OK を押すと、名前・項目と一緒に書く', () => {
    const onSave = vi.fn();
    render(
      <DictionaryDialog
        dictionary={{ id: 'd1', name: 'D', entries: [], createdAt: 0, updatedAt: 0 }}
        onSave={onSave}
        onRemove={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    const depth = screen.getByRole('spinbutton', { name: 'トリガー検索範囲' });
    expect((depth as HTMLInputElement).value).toBe('2');
    expect(depth.parentElement?.parentElement?.textContent).toBe(
      'トリガー検索範囲直近件を参照（+送信前入力）',
    );
    fireEvent.change(depth, { target: { value: '5' } });
    fireEvent.click(screen.getByRole('button', { name: 'OK' }));
    expect(onSave).toHaveBeenCalledWith({ name: 'D', entries: [], scanDepth: 5 });
  });
});

describe('予約の名前', () => {
  const dialog = (name: string, onSave = vi.fn()) =>
    render(
      <DictionaryDialog
        dictionary={{ id: 'd1', name, entries: [], createdAt: 0, updatedAt: 0 }}
        onSave={onSave}
        onRemove={vi.fn()}
        onClose={vi.fn()}
      />,
    );

  it('# で始まる名前は付けられず、わけを出して元の名前で保存する', () => {
    const onSave = vi.fn();
    dialog('D', onSave);
    const name = screen.getByRole('textbox', { name: '名前' });
    fireEvent.change(name, { target: { value: '#mine' } });
    expect(screen.getByRole('alert').textContent).toContain('# で始まる');
    fireEvent.click(screen.getByRole('button', { name: 'OK' }));
    expect(onSave).toHaveBeenCalledWith({ name: 'D', entries: [], scanDepth: 2 });
  });

  it('予約の辞書（#memory）は名前を変えられない', () => {
    dialog('#memory');
    expect(screen.getByRole('textbox', { name: '名前' }).hasAttribute('readonly')).toBe(true);
  });
});

describe('狭い画面の項目', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('閉じた行は題だけにし、発動率などは開いた段に名前を添えて置く。変えた値は書ける', () => {
    stubMediaQuery(FULL_DIALOG_QUERY, true);
    const onSave = vi.fn();
    render(
      <DictionaryDialog
        dictionary={{
          id: 'd1',
          name: 'D',
          entries: [loreEntry({ keys: ['alpha'] })],
          createdAt: 0,
          updatedAt: 0,
        }}
        onSave={onSave}
        onRemove={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect(screen.getByRole('textbox', { name: 'タイトル' })).toBeTruthy();
    expect(screen.queryByRole('spinbutton', { name: '発動率' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '条件と追加内容' }));
    const field = screen.getByRole('spinbutton', { name: '発動率' });
    expect(field.closest('label')?.textContent).toContain('発動率');
    fireEvent.change(field, { target: { value: '40' } });
    fireEvent.click(screen.getByRole('button', { name: 'OK' }));
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ entries: [expect.objectContaining({ probability: 40 })] }),
    );
  });
});
