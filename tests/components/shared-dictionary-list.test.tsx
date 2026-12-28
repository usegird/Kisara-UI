// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { SharedDictionaryList } from '@/components/llm/dictionary/SharedDictionaryList';
import { memoryTable } from '@/store/persist/chat-repo';
import { installEmbeddingPort } from '@/store/ports/embedding-port';
import { useChatStore } from '@/store/use-chat-store';
import { installDictionaryTable, useDictionariesStore } from '@/store/use-dictionaries-store';
import { installPresetTable, usePresetsStore } from '@/store/use-presets-store';
import { useSettingsStore } from '@/store/use-settings-store';

import { fakeEmbeddingPort } from '../helpers/embedding';
import { LEAK_ALLOWANCE, LEAK_ROUNDS, leakWatch } from '../helpers/leak';
import { chat, loreEntry } from '../helpers/llm';

beforeEach(() => {
  installEmbeddingPort(fakeEmbeddingPort());
  installPresetTable(memoryTable());
  installDictionaryTable(memoryTable());
  usePresetsStore.setState({ presets: {}, loaded: true });
  useDictionariesStore.setState({ dictionaries: {}, loaded: true });
  useSettingsStore.setState({ dialogLayouts: {} });
  useChatStore.setState({ chats: { c1: chat() } });
});

afterEach(() => {
  cleanup();
  installPresetTable(null);
  installDictionaryTable(null);
});

function adopt(name: string, contents: readonly string[]) {
  const entries = contents.map((content) => loreEntry({ keys: [content], content }));
  return useDictionariesStore.getState().adopt(name, entries).dictionary;
}

describe('一覧', () => {
  it('共通の辞書が無ければ何も出さない。見出しを付けず、作る・取り込むボタンも置かない', () => {
    const { container } = render(<SharedDictionaryList chatId="c1" />);
    expect(container.textContent).toBe('');
    act(() => {
      adopt('Book', ['a']);
    });
    expect(screen.getByText('Book')).toBeTruthy();
    expect(screen.queryByText('共通辞書')).toBeNull();
    expect(screen.queryByRole('button', { name: '新規作成' })).toBeNull();
  });

  it('当てている辞書だけ、ダイアログのアイコンでこの会話の画面に出し入れする', () => {
    const book = adopt('Book', ['a']);
    const { unmount } = render(<SharedDictionaryList chatId="c1" />);
    expect(screen.queryByRole('button', { name: '辞書「Book」をダイアログで表示' })).toBeNull();
    unmount();
    useChatStore.setState({ chats: { c1: chat([], { sharedDictionaryIds: [book.id] }) } });
    render(<SharedDictionaryList chatId="c1" />);
    const toggle = screen.getByRole('button', { name: '辞書「Book」をダイアログで表示' });
    fireEvent.click(toggle);
    expect(useChatStore.getState().chats.c1?.sharedDialogs).toEqual([
      { id: book.id, place: 'right' },
    ]);
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(toggle);
    expect(useChatStore.getState().chats.c1?.sharedDialogs).toEqual([]);
  });

  it('編集のダイアログの見出しに「共通辞書：」を付け、共通辞書のチェックは入れたまま押せない', () => {
    adopt('Book', ['a']);
    render(<SharedDictionaryList chatId="c1" />);
    fireEvent.click(screen.getByRole('button', { name: 'Book を編集' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('共通辞書：Book')).toBeTruthy();
    const check = within(dialog).getByRole('checkbox', { name: '共通辞書' });
    expect((check as HTMLInputElement).checked).toBe(true);
    expect(check.hasAttribute('disabled')).toBe(true);
    fireEvent.click(within(dialog).getByRole('button', { name: '削除' }));
    expect(
      screen.getByText(
        '辞書「Book」は共通辞書です。 削除すると他の会話からもこの辞書が消えます。この操作は元に戻せません。削除してもよろしいですか？',
        { normalizer: (text) => text.replace(/\s+/gu, ' ') },
      ),
    ).toBeTruthy();
  });

  it('既定では当てず、この会話で当てる辞書を上に並べ、チェックで会話に入れる', () => {
    const own = adopt('Own', ['a']);
    const global = adopt('Global', ['b']);
    useChatStore.setState({ chats: { c1: chat([], { sharedDictionaryIds: [global.id] }) } });
    render(<SharedDictionaryList chatId="c1" />);

    const checks = screen.getAllByRole('checkbox');
    expect(checks.map((check) => check.getAttribute('aria-label'))).toEqual([
      'Global をすべての会話で有効にする',
      'Own をすべての会話で有効にする',
    ]);

    fireEvent.click(checks[1] as HTMLElement);
    expect(useChatStore.getState().chats.c1?.sharedDictionaryIds).toEqual([global.id, own.id]);
  });

  it('ダイアログの消すアイコンで確認を出し、決めると一覧と有効にした並びから外す', () => {
    const book = adopt('Book', ['a']);
    useChatStore.setState({ chats: { c1: chat([], { sharedDictionaryIds: [book.id] }) } });
    render(<SharedDictionaryList chatId="c1" />);
    expect(screen.queryByRole('button', { name: 'Book を消す' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Book を編集' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '削除' }));
    expect(screen.getByText('辞書を削除しますか？')).toBeTruthy();
    expect(screen.getByText(/辞書「Book」は共通辞書です。/u)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '削除する' }));
    expect(useDictionariesStore.getState().dictionaries[book.id]).toBeUndefined();
    expect(useDictionariesStore.getState().dictionaries[book.id]).toBeUndefined();
  });
});

const TRIGGER = 'トリガーワード';

describe('辞書のダイアログ', () => {
  it('絞り込みで項目を減らす。名前は OK で辞書に書いて閉じ、Escape は打ちかけを戻す', () => {
    const book = adopt('Book', ['apple', 'banana']);
    render(<SharedDictionaryList chatId="c1" />);
    fireEvent.click(screen.getByRole('button', { name: 'Book を編集' }));
    const dialog = screen.getByRole('dialog');

    fireEvent.change(within(dialog).getByRole('searchbox'), { target: { value: 'ban' } });
    const rows = within(dialog).getAllByRole('button', { name: '条件と追加内容' });
    expect(rows).toHaveLength(1);
    fireEvent.click(rows[0]!);
    const trigger = within(dialog).getByRole('textbox', { name: TRIGGER });
    expect((trigger as HTMLInputElement).value).toBe('banana');

    const name = within(dialog).getByRole('textbox', { name: '名前' });
    fireEvent.change(name, { target: { value: 'Draft' } });
    fireEvent.keyDown(name, { key: 'Escape' });
    expect((name as HTMLInputElement).value).toBe('Book');
    expect(screen.getByRole('dialog')).toBeTruthy();

    fireEvent.change(name, { target: { value: 'Renamed' } });
    fireEvent.keyDown(name, { key: 'Enter' });
    expect(useDictionariesStore.getState().dictionaries[book.id]?.name).toBe('Book');
    fireEvent.click(within(dialog).getByRole('button', { name: 'OK' }));
    expect(useDictionariesStore.getState().dictionaries[book.id]?.name).toBe('Renamed');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('項目を足して直し、追加先を選ぶ。「*」は常に入れる。消すのは確かめない', () => {
    const book = adopt('Book', ['apple']);
    render(<SharedDictionaryList chatId="c1" />);
    const entries = () => useDictionariesStore.getState().dictionaries[book.id]?.entries ?? [];
    const open = () => {
      fireEvent.click(screen.getByRole('button', { name: 'Book を編集' }));
      return screen.getByRole('dialog');
    };
    const added = (dialog: HTMLElement, role: string, name: string) =>
      within(dialog).getAllByRole(role, { name }).at(-1)!;
    const ok = (dialog: HTMLElement) =>
      fireEvent.click(within(dialog).getByRole('button', { name: 'OK' }));

    let dialog = open();
    fireEvent.click(within(dialog).getByRole('button', { name: '追加' }));
    const details = added(dialog, 'button', '条件と追加内容');
    expect(details.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(details);
    expect(entries()).toHaveLength(1);
    const trigger = added(dialog, 'textbox', TRIGGER);
    fireEvent.change(trigger, { target: { value: '*, pear、 梨 ,' } });
    fireEvent.blur(trigger);
    const condition = within(dialog).getByRole('textbox', { name: '追加条件' });
    fireEvent.change(condition, { target: { value: 'night' } });
    fireEvent.blur(condition);
    fireEvent.change(added(dialog, 'combobox', '追加先'), { target: { value: 'historyEnd' } });
    fireEvent.change(added(dialog, 'combobox', '発言者'), { target: { value: 'user' } });
    fireEvent.change(added(dialog, 'spinbutton', '位置'), { target: { value: '-2' } });
    const probability = added(dialog, 'spinbutton', '発動率');
    expect(probability.getAttribute('step')).toBe('10');
    fireEvent.change(probability, { target: { value: '30' } });
    const logic = within(dialog).getByRole('combobox', { name: '追加条件の論理' });
    fireEvent.change(logic, { target: { value: 'nand' } });
    expect(condition.getAttribute('placeholder')).toBe(
      'カンマ区切り。すべては出ていないときだけ入れる',
    );
    ok(dialog);
    expect(entries()).toHaveLength(2);
    expect(entries()[1]).toMatchObject({
      keys: ['pear', '梨'],
      secondaryKeys: ['night'],
      constant: true,
      historyStart: false,
      depth: { depth: 2, role: 'user' },
      logic: 'nand',
      probability: 30,
    });

    dialog = open();
    fireEvent.change(added(dialog, 'combobox', '追加先'), { target: { value: 'historyStart' } });
    ok(dialog);
    expect(entries()[1]).toMatchObject({ historyStart: true, depth: null });

    dialog = open();
    fireEvent.click(added(dialog, 'button', '項目を消す'));
    ok(dialog);
    expect(entries().map((entry) => entry.content)).toEqual(['apple']);
  });

  it('「近似」のチェックは発言者の列の右にあり、トリガーワードと追加条件を残したまま書く', () => {
    const book = adopt('Book', ['apple']);
    useSettingsStore.setState({ loreSemantic: false });
    render(<SharedDictionaryList chatId="c1" />);
    fireEvent.click(screen.getByRole('button', { name: 'Book を編集' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: '条件と追加内容' }));
    fireEvent.change(within(dialog).getByRole('combobox', { name: '追加先' }), {
      target: { value: 'historyEnd' },
    });
    const semantic = within(dialog).getByRole<HTMLInputElement>('checkbox', { name: '近似' });
    const role = within(dialog).getByRole('combobox', { name: '発言者' });
    expect(role.nextElementSibling).toBe(semantic);
    expect(semantic.checked).toBe(false);
    fireEvent.click(semantic);
    const condition = within(dialog).getByRole('textbox', { name: '追加条件' });
    fireEvent.change(condition, { target: { value: 'fruit、red' } });
    fireEvent.blur(condition);
    fireEvent.click(within(dialog).getByRole('button', { name: 'OK' }));
    const entries = useDictionariesStore.getState().dictionaries[book.id]?.entries ?? [];
    expect(entries[0]).toMatchObject({
      logic: 'or',
      semantic: true,
      keys: ['apple'],
      secondaryKeys: ['fruit', 'red'],
    });
  });

  it('キャンセルは確かめずに直しかけを捨てて閉じ、× か Escape は閉じてよいかを確かめる', () => {
    const book = adopt('Book', ['apple']);
    render(<SharedDictionaryList chatId="c1" />);
    fireEvent.click(screen.getByRole('button', { name: 'Book を編集' }));
    let dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: '追加' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'キャンセル' }));
    expect(screen.queryByRole('dialog')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Book を編集' }));
    dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: '追加' }));
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(screen.getByText('編集中の内容')).toBeTruthy();
    expect(screen.getByText('変更は保存されていません。閉じてもよろしいですか？')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'OK' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(useDictionariesStore.getState().dictionaries[book.id]?.entries).toHaveLength(1);
  });

  it('絞り込んでいる間は取っ手を出さない', () => {
    adopt('Book', ['apple', 'banana']);
    render(<SharedDictionaryList chatId="c1" />);
    fireEvent.click(screen.getByRole('button', { name: 'Book を編集' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getAllByRole('button', { name: /を並べ替える$/u })).toHaveLength(2);
    fireEvent.change(within(dialog).getByRole('searchbox'), { target: { value: 'ban' } });
    expect(within(dialog).queryAllByRole('button', { name: /を並べ替える$/u })).toHaveLength(0);
  });

  it('開け閉めを繰り返しても、閉じたダイアログを残さない', async () => {
    adopt('Book', ['a']);
    const leak = leakWatch();
    render(<SharedDictionaryList chatId="c1" />);
    for (let round = 0; round < LEAK_ROUNDS; round += 1) {
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Book を編集' }));
        await Promise.resolve();
      });
      leak.watch(await screen.findByRole('dialog'));
      await act(async () => {
        fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
        await Promise.resolve();
      });
    }
    expect(await leak.survivors()).toBeLessThanOrEqual(LEAK_ALLOWANCE);
  });
});
