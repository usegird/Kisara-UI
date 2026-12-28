// @vitest-environment jsdom
import { cleanup, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { useDialogBooks } from '@/components/llm/choice/use-dialog-books';
import { BookDialog } from '@/components/llm/dialogs/BookDialog';
import { useChatStore } from '@/store/use-chat-store';
import { useDictionariesStore } from '@/store/use-dictionaries-store';

import { chat, chatMessage, loreEntry } from '../helpers/llm';

const entries = [
  loreEntry({ keys: ['castle'], content: 'A castle.', comment: 'Castle' }),
  loreEntry({ keys: ['dragon'], content: 'A dragon.', comment: 'Dragon' }),
];

beforeEach(() => {
  useDictionariesStore.setState({ dictionaries: {}, loaded: true });
  useChatStore.setState({
    chats: {
      c1: chat([chatMessage('u1', 'user', ['the castle'])], {
        lorebooks: [
          { id: 'b1', name: 'Book', entries, dialog: { place: 'right' } },
          { id: 'b2', name: 'Off', entries, off: true, dialog: { place: 'right' } },
        ],
        sharedDialogs: [{ id: 's1', place: 'left' }],
      }),
    },
  });
});

afterEach(cleanup);

describe('辞書のダイアログ', () => {
  it('入れていても、今のトリガーワードが当たっていない項目は暗い文字にする', () => {
    render(<BookDialog chatId="c1" bookId="b1" host={document.body} layout="list" />);
    const row = (name: string) => screen.getByRole('checkbox', { name });
    expect(row('Castle').getAttribute('aria-checked')).toBe('true');
    expect(row('Castle').className).toContain('text-foreground');
    expect(row('Dragon').getAttribute('aria-checked')).toBe('true');
    expect(row('Dragon').className).toContain('text-muted-foreground');
  });

  it('会話で切った辞書と、この会話で当てていない共通の辞書は出さない', () => {
    const { result } = renderHook(() => useDialogBooks('c1'));
    expect(result.current.map((book) => book.id)).toEqual(['b1']);
  });
});
