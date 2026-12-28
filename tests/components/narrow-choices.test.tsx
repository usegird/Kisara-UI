// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Chat } from '@/chat/types';
import { BooksOpenButton } from '@/components/llm/choice/BooksOpenButton';
import { ChatImageLayout } from '@/components/llm/workspace/ChatImageLayout';
import { t } from '@/i18n';
import { NARROW_SCREEN_QUERY } from '@/lib/media-query';
import { useChatStore } from '@/store/use-chat-store';
import { useChoiceDialogsStore } from '@/store/use-choice-dialogs-store';
import { useSettingsStore } from '@/store/use-settings-store';

import { stubMediaQuery } from '../helpers/dom';
import { chat, chatMessage, outlineBook } from '../helpers/llm';

function withDialogs(): Chat {
  const message = chatMessage('m1', 'assistant', ['a']);
  const offered = { question: 'どちらへ', options: ['北', '南'] };
  return {
    ...chat([{ ...message, candidates: message.candidates.map((item) => ({ ...item, offered })) }]),
    choiceArea: 'open',
    lorebooks: [{ ...outlineBook(['One']), dialog: { place: 'right' } }],
  };
}

beforeEach(() => {
  useChoiceDialogsStore.setState({ offeredClosed: {}, openBooks: {} });
  useSettingsStore.setState({ chatChoicePlace: 'right', chatOfferedPlace: 'right' });
  useChatStore.setState({ chats: { c1: withDialogs() } });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  useChatStore.setState({ chats: {} });
});

function stacked(part: HTMLElement): boolean {
  return screen.getByTestId('composer').parentElement?.contains(part) === true;
}

const choiceParts = (): HTMLElement[] => [
  screen.getByText(/北/),
  screen.getByRole('heading', { name: t('llm.choice.templates') }),
];

const bookName = { name: t('llm.choice.bookMove', { name: 'Outline' }) };

function renderLayout(): void {
  render(
    <ChatImageLayout
      chatId="c1"
      log={<div />}
      composer={
        <div data-testid="composer">
          <BooksOpenButton chatId="c1" />
        </div>
      }
    />,
  );
}

const outerClass = (): string => document.querySelector('[style*="--chat-col-l"]')?.className ?? '';

describe('狭い画面', () => {
  beforeEach(() => stubMediaQuery(NARROW_SCREEN_QUERY, true));

  it('右に置いた選択肢とテンプレートを入力欄の上に出し、置き場の設定は変えない', () => {
    renderLayout();
    expect(choiceParts().map(stacked)).toEqual([true, true]);
    expect(outerClass()).not.toContain('[--chat-a-r:calc(');
    expect(useSettingsStore.getState().chatOfferedPlace).toBe('right');
    expect(useSettingsStore.getState().chatChoicePlace).toBe('right');
  });

  it('辞書は出したままにせず、アイコンで開け閉めする', () => {
    renderLayout();
    expect(screen.queryByRole('button', bookName)).toBeNull();
    const icon = screen.getByRole('button', { name: t('llm.choice.booksOpen') });
    fireEvent.click(icon);
    expect(stacked(screen.getByRole('button', bookName))).toBe(true);
    expect(icon.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(icon);
    expect(screen.queryByRole('button', bookName)).toBeNull();
  });

  it('辞書の × は引っ込めるだけで、出す印は外さない', () => {
    renderLayout();
    const icon = screen.getByRole('button', { name: t('llm.choice.booksOpen') });
    fireEvent.click(icon);
    fireEvent.click(
      screen.getByRole('button', { name: t('llm.choice.bookClose', { name: 'Outline' }) }),
    );
    expect(screen.queryByRole('button', bookName)).toBeNull();
    expect(icon.getAttribute('aria-pressed')).toBe('false');
    expect(useChatStore.getState().chats['c1']?.lorebooks?.[0]?.dialog).toEqual({ place: 'right' });
  });

  it('ダイアログで出す辞書が無ければアイコンを出さない', () => {
    useChatStore.setState({ chats: { c1: { ...withDialogs(), lorebooks: [] } } });
    renderLayout();
    expect(screen.queryByRole('button', { name: t('llm.choice.booksOpen') })).toBeNull();
  });
});

it('広い画面では 3 つとも右の列に出し、辞書のアイコンは出さない', () => {
  stubMediaQuery(NARROW_SCREEN_QUERY, false);
  renderLayout();
  expect([...choiceParts(), screen.getByRole('button', bookName)].map(stacked)).toEqual([
    false,
    false,
    false,
  ]);
  expect(outerClass()).toContain('[--chat-a-r:calc(');
  expect(screen.queryByRole('button', { name: t('llm.choice.booksOpen') })).toBeNull();
});
