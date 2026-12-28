// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { ChatConnectionPanel } from '@/components/llm/side-panel/ChatConnectionPanel';

afterEach(cleanup);

describe('パラメタのタブへ移した欄', () => {
  it('システムメッセージをまとめる・Web 検索を設定のタブに出さない', () => {
    render(<ChatConnectionPanel />);
    expect(screen.queryByRole('switch', { name: 'システムメッセージをまとめる' })).toBeNull();
    expect(screen.queryByText('Web 検索')).toBeNull();
  });
});

describe('バックアップ', () => {
  it('見出し・スイッチとその説明・ストレージを参照のリンクを出し、戻すボタンは置かない', () => {
    render(<ChatConnectionPanel />);
    expect(screen.getByText('バックアップ')).toBeTruthy();
    expect(screen.getByRole('switch', { name: 'ComfyUI にバックアップを保存する' })).toBeTruthy();
    const heading = screen.getByText('ブラウザデータの管理');
    const link = screen.getByRole('button', { name: '> ストレージを参照' });
    expect(heading.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(link.className).toContain('underline');
    expect(screen.getByRole('button', { name: '> ストレージを参照' })).toBeTruthy();
    expect(
      screen.getByText(
        'ComfyUI のユーザーフォルダ（kisara/）に会話内容やプリセットのバックアップを保存する。',
      ),
    ).toBeTruthy();
    expect(screen.queryByText(/対策のため/)).toBeNull();
    const hint = screen.getByText(/ユーザーフォルダに残している物を参照する/);
    const manage = screen.getByRole('button', { name: '> ストレージを参照' });
    expect(manage.compareDocumentPosition(hint) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const restores = screen
      .getAllByRole('button')
      .filter((button) => button.textContent?.startsWith('バックアップから') === true);
    expect(restores).toEqual([]);
  });
});
