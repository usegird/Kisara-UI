// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { EMPTY_CHARACTER } from '@/chat/card';
import { PresetUnitRow } from '@/components/llm/prompt/PresetUnitRow';
import { memoryTable } from '@/store/persist/chat-repo';
import { useChatStore } from '@/store/use-chat-store';
import { installPresetTable, usePresetsStore } from '@/store/use-presets-store';

import { chat } from '../helpers/llm';

const fields = { ...EMPTY_CHARACTER, name: 'Aria', description: 'edited' };

beforeEach(() => {
  installPresetTable(memoryTable());
  usePresetsStore.getState().add('A', EMPTY_CHARACTER, null, []);
  usePresetsStore.getState().add('B', EMPTY_CHARACTER, null, []);
  useChatStore.setState({ chats: { c1: chat([], { presetName: 'A', character: fields }) } });
});

afterEach(() => {
  cleanup();
  installPresetTable(null);
  usePresetsStore.setState({ presets: {} });
});

function renderRow(): void {
  const current = useChatStore.getState().chats.c1;
  if (current === undefined) throw new Error('no chat');
  render(<PresetUnitRow chatId="c1" chat={current} />);
}

function typeName(name: string): void {
  fireEvent.change(screen.getByRole('combobox', { name: /プリセットの名前/ }), {
    target: { value: name },
  });
}

const presetNamed = (name: string) =>
  Object.values(usePresetsStore.getState().presets).find((item) => item.name === name);

describe('プリセットの行', () => {
  it('名前の欄の初めの値は会話が覚えたプリセットの名前', () => {
    renderRow();
    const field = screen.getByRole('combobox', { name: /プリセットの名前/ });
    expect((field as HTMLInputElement).value).toBe('A');
  });

  it('保存は名前の欄の文字と同じ名前のプリセットを上書きし、会話の名前もそれにする', () => {
    renderRow();
    typeName('B');
    fireEvent.click(screen.getByRole('button', { name: '保存（上書き）' }));
    expect(presetNamed('B')?.fields.description).toBe('edited');
    expect(presetNamed('A')?.fields.description).toBe('');
    expect(useChatStore.getState().chats.c1?.presetName).toBe('B');
  });

  it('同じ名前が無ければ、保存はその名前で新しく作る', () => {
    renderRow();
    typeName('C');
    fireEvent.click(screen.getByRole('button', { name: '保存（上書き）' }));
    expect(Object.keys(usePresetsStore.getState().presets)).toHaveLength(3);
    expect(presetNamed('C')?.fields.description).toBe('edited');
    expect(useChatStore.getState().chats.c1?.presetName).toBe('C');
  });

  it('削除は名前の欄の文字と同じ名前のプリセットを消し、会話の名前を外す', () => {
    renderRow();
    typeName('B');
    fireEvent.click(screen.getByRole('button', { name: 'B を削除' }));
    expect(presetNamed('B')).toBeUndefined();
    expect(presetNamed('A')).toBeDefined();
    expect(useChatStore.getState().chats.c1?.presetName).toBeNull();
  });

  it('同じ名前が無ければ削除は押せない', () => {
    renderRow();
    typeName('C');
    const remove = screen.getByRole('button', { name: 'プリセットを削除' });
    expect((remove as HTMLButtonElement).disabled).toBe(true);
  });
});
