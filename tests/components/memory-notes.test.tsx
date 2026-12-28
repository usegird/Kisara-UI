// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { CommandNotes } from '@/components/llm/message/CommandNotes';
import { MemoryStateNote } from '@/components/llm/message/MemoryNotes';
import { useChatMemoryStore } from '@/store/use-chat-memory-store';
import { useChatStore } from '@/store/use-chat-store';
import { useDictionariesStore } from '@/store/use-dictionaries-store';

import { chat, loreEntry } from '../helpers/llm';

const ENTRIES = [loreEntry({ comment: '2026-01-01 猫', content: 'ミケ' })];

beforeEach(() => {
  const note = { kind: 'remembered', afterId: 'a1', id: 'n1', titles: ['猫', '誕生日'] } as const;
  const sharedDictionaryIds = ['#memory'];
  useChatStore.setState({ chats: { c1: chat([], { commandNotes: [note], sharedDictionaryIds }) } });
  const book = { id: '#memory', name: '#memory', entries: ENTRIES, createdAt: 0, updatedAt: 0 };
  useDictionariesStore.setState({ dictionaries: { '#memory': book }, loaded: true });
  useChatMemoryStore.setState({
    states: {},
    undos: { c1: { noteId: 'n1', before: null, written: ENTRIES, enabled: true } },
  });
});

afterEach(cleanup);

describe('記憶した行', () => {
  it('題を並べ、元に戻すと行と辞書を消す', () => {
    render(<CommandNotes chatId="c1" afterId="a1" />);
    expect(screen.getByText('記憶しました: 猫、誕生日')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '元に戻す' }));
    expect(screen.queryByText(/記憶しました/)).toBeNull();
    expect(useDictionariesStore.getState().dictionaries).toEqual({});
    expect(useChatStore.getState().chats.c1?.sharedDictionaryIds).toBeUndefined();
  });

  it('戻す控えが無ければ「開く」だけを出し、押すと記憶の辞書のダイアログを開く', () => {
    useChatMemoryStore.setState({ undos: {} });
    render(<CommandNotes chatId="c1" afterId="a1" />);
    expect(screen.queryByRole('button', { name: '元に戻す' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '開く' }));
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getByRole('dialog').querySelector('h2')?.textContent).toContain('#memory');
  });
});

describe('ログの末尾の知らせ', () => {
  it('記憶している間は status、失敗は理由を添えて alert で出す', () => {
    useChatMemoryStore.setState({ states: { c1: { kind: 'running' } } });
    const { rerender } = render(<MemoryStateNote chatId="c1" />);
    expect(screen.getByRole('status').textContent).toBe('記憶しています…');
    const failure = { kind: 'bad-response' } as const;
    useChatMemoryStore.setState({ states: { c1: { kind: 'failed', failure } } });
    rerender(<MemoryStateNote chatId="c1" />);
    expect(screen.getByRole('alert').textContent).toMatch(/^記憶できませんでした。.+/);
  });
});
