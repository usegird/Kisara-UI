// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { EMPTY_CHARACTER } from '@/chat/card';
import type { Chat } from '@/chat/types';
import { ChoiceSlot } from '@/components/llm/choice/ChoiceSlot';
import { ChoicesOpenButton } from '@/components/llm/choice/ChoicesOpenButton';
import { ChoiceStartCards } from '@/components/llm/choice/ChoiceStartCards';
import { MarkdownText } from '@/components/shared/MarkdownText';
import { t } from '@/i18n';
import { useChatStore } from '@/store/use-chat-store';
import { useChoiceDialogsStore } from '@/store/use-choice-dialogs-store';
import { useSettingsStore } from '@/store/use-settings-store';

import { chat, chatMessage, outlineBook } from '../helpers/llm';

beforeEach(() => {
  useChoiceDialogsStore.setState({ offeredClosed: {} });
});

afterEach(() => {
  cleanup();
  useChatStore.setState({ chats: {} });
});

const greetings = { ...EMPTY_CHARACTER, firstMes: 'Hello.', alternateGreetings: ['Again.'] };

const opened = (base: Chat): Chat => ({ ...base, choiceArea: 'open' });

const icons = (): string[] =>
  screen
    .getAllByRole('button')
    .flatMap((button) =>
      button.dataset.choiceIcon === undefined ? [] : [button.dataset.choiceIcon],
    );

describe('テンプレートの並び', () => {
  it('構成の相談だけを 1 つの並びに置く（カードの初期メッセージは並べない）', () => {
    useChatStore.setState({ chats: { c1: opened(chat([], { character: greetings })) } });
    render(<ChoiceSlot chatId="c1" layout="list" />);
    expect(icons()).toEqual(Array<string>(6).fill('consult'));
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe(t('llm.choice.templates'));
  });

  it('上下の行では小さいカードを横に並べる', () => {
    useChatStore.setState({ chats: { c1: opened(chat([])) } });
    render(<ChoiceSlot chatId="c1" layout="wrap" />);
    const card = screen.getByRole('button', { name: 'ロールプレイ' });
    expect(card.parentElement?.className).toContain('flex-wrap');
  });
});

describe('出す・縮める・閉じる', () => {
  it('既定は出さず、テンプレートを表示のアイコンで会話ごとに出し入れし、× でも閉じる', () => {
    useChatStore.setState({ chats: { c1: chat([]), c2: chat([]) } });
    render(
      <>
        <ChoiceSlot chatId="c1" layout="list" />
        <ChoicesOpenButton chatId="c1" />
      </>,
    );
    expect(screen.queryByRole('heading', { level: 2 })).toBeNull();
    const open = screen.getByRole('button', { name: t('llm.choice.open') });
    fireEvent.click(open);
    expect(useChatStore.getState().chats.c1?.choiceArea).toBe('open');
    expect(useChatStore.getState().chats.c2?.choiceArea).toBeUndefined();
    expect(open.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(open);
    expect(useChatStore.getState().chats.c1?.choiceArea).toBeUndefined();
    fireEvent.click(open);
    fireEvent.click(screen.getByRole('button', { name: t('llm.choice.close') }));
    expect(useChatStore.getState().chats.c1?.choiceArea).toBeUndefined();
    expect(screen.queryByRole('heading', { level: 2 })).toBeNull();
  });

  it('dialog を持つ辞書だけをダイアログで出し、見出しは辞書の名前。× で dialog を外す', () => {
    useChatStore.setState({ chats: { c1: { ...chat([]), lorebooks: [outlineBook(['One'])] } } });
    render(<ChoiceSlot chatId="c1" layout="list" templates={false} books={['book']} />);
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Outline');
    const step = screen.getByRole('checkbox', { name: 'One' });
    fireEvent.click(step);
    expect(useChatStore.getState().chats.c1?.lorebooks?.[0]?.entries[0]?.enabled).toBe(false);
    expect(screen.getByRole('checkbox', { name: 'One' }).className).toContain(
      'text-muted-foreground',
    );
    fireEvent.click(
      screen.getByRole('button', { name: t('llm.choice.bookClose', { name: 'Outline' }) }),
    );
    expect(useChatStore.getState().chats.c1?.lorebooks?.[0]?.dialog).toBeUndefined();
  });

  it('同じ置き場では、設定の並びで辞書のダイアログとテンプレートの上下を決める', () => {
    useChatStore.setState({
      chats: { c1: { ...opened(chat([])), lorebooks: [outlineBook(['One'])] } },
    });
    const headings = (): string[] =>
      screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent);
    useSettingsStore.setState({ chatTemplatesFirst: false });
    const { rerender } = render(<ChoiceSlot chatId="c1" layout="list" books={['book']} />);
    expect(headings()).toEqual(['Outline', t('llm.choice.templates')]);
    useSettingsStore.setState({ chatTemplatesFirst: true });
    rerender(<ChoiceSlot chatId="c1" layout="list" books={['book']} />);
    expect(headings()).toEqual([t('llm.choice.templates'), 'Outline']);
    rerender(<ChoiceSlot chatId="c1" layout="list" />);
    expect(headings()).toEqual([t('llm.choice.templates')]);
    useSettingsStore.setState({ chatTemplatesFirst: false });
  });

  it('縮めると見出しの帯だけになり、広げると一覧を戻す。移動のアイコンを置く', () => {
    useChatStore.setState({ chats: { c1: opened(chat([])) } });
    render(<ChoiceSlot chatId="c1" layout="list" />);
    expect(screen.getByRole('button', { name: t('llm.choice.move') })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: t('llm.choice.fold') }));
    expect(useChatStore.getState().chats.c1?.choiceArea).toBe('folded');
    expect(icons()).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: t('llm.choice.unfold') }));
    expect(icons()).toContain('consult');
  });
});

describe('始まる前の画面のテンプレート', () => {
  it('構成の相談を押すと初期メッセージを置き、選択肢の場所は出さない', () => {
    useChatStore.setState({ chats: { c1: chat([]) } });
    render(<ChoiceStartCards chatId="c1" />);
    fireEvent.click(screen.getByRole('button', { name: 'ロールプレイ' }));
    expect(useChatStore.getState().chats.c1?.messages.at(-1)?.placed).toBe(true);
    expect(useChatStore.getState().chats.c1?.choiceArea).toBeUndefined();
  });
});

describe('LLM が示した選択肢', () => {
  it('最後の応答が示した選択肢を先頭に番号付きで並べ、押すと入力欄に「番号. 選択肢」を入れる（送らない）', () => {
    const reply: ReturnType<typeof chatMessage> = {
      ...chatMessage('a1', 'assistant', ['A hall.']),
      candidates: [
        {
          content: 'A hall.',
          reasoning: '',
          end: { kind: 'done', reason: null },
          offered: { options: ['Left door', 'Right door'] },
        },
      ],
    };
    useChatStore.setState({ chats: { c1: opened(chat([reply])) }, drafts: {} });
    render(<ChoiceSlot chatId="c1" layout="list" />);
    expect(icons().slice(0, 2)).toEqual(['reply', 'reply']);
    fireEvent.click(screen.getByRole('button', { name: '2. Right door' }));
    expect(useChatStore.getState().drafts.c1).toBe('2. Right door');
    expect(useChatStore.getState().chats.c1?.messages).toHaveLength(1);
  });
});

describe('LLM の選択肢', () => {
  const offeredChat = (after: readonly ReturnType<typeof chatMessage>[] = []): Chat => {
    const reply = chatMessage('a1', 'assistant', ['A hall.']);
    const candidate = { ...reply.candidates[0]!, offered: { options: ['Left', 'Right'] } };
    return chat([
      chatMessage('u1', 'user', ['hi']),
      { ...reply, candidates: [candidate] },
      ...after,
    ]);
  };

  it('テンプレートとは別の枠に出し、押すと入力欄に入れる。テンプレートの枠は開かない', () => {
    useChatStore.setState({ chats: { c1: offeredChat() } });
    render(<ChoiceSlot chatId="c1" layout="list" />);
    const dialog = screen.getByRole('region', { name: t('llm.choice.offered') });
    expect(
      within(dialog)
        .getAllByRole('button')
        .map((button) => button.dataset.choiceIcon),
    ).toContain('reply');
    expect(screen.queryByRole('region', { name: t('llm.choice.templates') })).toBeNull();
    fireEvent.click(within(dialog).getByRole('button', { name: '2. Right' }));
    expect(useChatStore.getState().drafts.c1).toBe('2. Right');
  });

  it('見出しは「選択肢」と移動・×で、示された問いは中身の上に出す。テンプレートより上に置く', () => {
    const reply = chatMessage('a1', 'assistant', ['A hall.']);
    const offered = { question: 'Which way?', options: ['Left', 'Right'] };
    const candidate = { ...reply.candidates[0]!, offered };
    const asked = chat([chatMessage('u1', 'user', ['hi']), { ...reply, candidates: [candidate] }]);
    useChatStore.setState({ chats: { c1: { ...asked, choiceArea: 'open' } } });
    render(<ChoiceSlot chatId="c1" layout="list" />);
    const dialog = screen.getByRole('region', { name: t('llm.choice.offered') });
    expect(within(dialog).getByRole('heading').textContent).toBe(t('llm.choice.offered'));
    expect(within(dialog).getByText('Which way?').tagName).toBe('P');
    expect(within(dialog).getByRole('button', { name: t('llm.choice.offeredMove') })).toBeTruthy();
    const templates = screen.getByRole('region', { name: t('llm.choice.templates') });
    const order = dialog.compareDocumentPosition(templates);
    expect(order & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('後に発言が続けば消え、× で閉じたらその応答の間は出さない', () => {
    useChatStore.setState({ chats: { c1: offeredChat() } });
    render(<ChoiceSlot chatId="c1" layout="list" />);
    fireEvent.click(screen.getByRole('button', { name: t('llm.choice.offeredClose') }));
    expect(screen.queryByRole('region', { name: t('llm.choice.offered') })).toBeNull();
    cleanup();
    useChatStore.setState({ chats: { c1: offeredChat([chatMessage('u2', 'user', ['1. Left'])]) } });
    render(<ChoiceSlot chatId="c1" layout="list" />);
    expect(screen.queryByRole('region', { name: t('llm.choice.offered') })).toBeNull();
  });
});

describe('構成の相談の選択肢', () => {
  it('押すと付加情報を埋めた初期メッセージを応答として置き、本文では畳む', () => {
    useChatStore.setState({ chats: { c1: opened(chat([])) } });
    render(<ChoiceSlot chatId="c1" layout="list" />);
    fireEvent.click(screen.getByRole('button', { name: 'ロールプレイ' }));
    const last = useChatStore.getState().chats.c1?.messages.at(-1);
    expect(last?.role).toBe('assistant');
    expect(last?.candidates[0]?.content).toMatch(/^`{3,}kisara-context$/mu);
    cleanup();
    render(<MarkdownText text={last?.candidates[0]?.content ?? ''} />);
    expect(screen.getByText('送る付加情報').closest('details')?.open).toBe(false);
  });
});

describe('プロット進行のテンプレート', () => {
  it('押すとアウトラインと構成の項目を作らせる相談の初期メッセージを置く', () => {
    useChatStore.setState({ chats: { c1: opened(chat([])) } });
    render(<ChoiceSlot chatId="c1" layout="list" />);
    fireEvent.click(screen.getByRole('button', { name: t('llm.advisor.plot.name') }));
    const content = useChatStore.getState().chats.c1?.messages.at(-1)?.candidates[0]?.content ?? '';
    expect(content).toContain('set "dialog": true');
    expect(content).toContain(t('llm.advisor.plot.role').slice(0, 20));
  });
});
