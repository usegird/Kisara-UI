// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { EditCallRecord } from '@/chat/types';
import { ChatMessageItem } from '@/components/llm/message/ChatMessageItem';
import { useChatStore } from '@/store/use-chat-store';

import { chat, chatMessage } from '../helpers/llm';

const roll: EditCallRecord = {
  id: 'd1',
  name: 'roll_dice',
  arguments: '{"count":2,"sides":6,"purpose":"登攀"}',
  state: 'approved',
  faces: [3, 5],
  at: 'You need 8 or more.'.length,
};

afterEach(() => {
  cleanup();
  useChatStore.setState({ chats: {} });
});

describe('本文の中のサイコロ', () => {
  it('成否まで判定した呼び出しは、補正後の値・目標値・成否も枠に出す', () => {
    const checked = {
      ...roll,
      arguments:
        '{"count":2,"sides":6,"purpose":"登攀","modifier":2,"target":10,"success":"atLeast"}',
    };
    const reply = chatMessage('a1', 'assistant', ['You need 10 or more.']);
    const candidate = { ...reply.candidates[0]!, editCalls: [checked] };
    useChatStore.setState({
      chats: {
        c1: chat([chatMessage('u1', 'user', ['climb']), { ...reply, candidates: [candidate] }]),
      },
    });
    render(
      <ChatMessageItem
        chatId="c1"
        messageId="a1"
        last
        canGenerate
        canRollback
        onRollback={vi.fn()}
        onFork={vi.fn()}
      />,
    );
    expect(screen.getByText('登攀: 2d6 → 3, 5')).toBeTruthy();
    const judgement = screen.getByText(/^判定 8\(\+2\) \/ 10\s+成功$/u);
    expect(judgement.textContent).toBe('判定 8(+2) / 10  成功');
  });

  it('呼んだ位置の前の文と後の文の間に出目だけの枠を出し、呼び出しの列には重ねて出さない', () => {
    const reply = chatMessage('a1', 'assistant', ['You need 8 or more.\n\n3 + 5 = 8. You climb.']);
    const candidate = { ...reply.candidates[0]!, editCalls: [roll] };
    useChatStore.setState({
      chats: {
        c1: chat([chatMessage('u1', 'user', ['climb']), { ...reply, candidates: [candidate] }]),
      },
    });
    render(
      <ChatMessageItem
        chatId="c1"
        messageId="a1"
        last
        canGenerate
        canRollback
        onRollback={vi.fn()}
        onFork={vi.fn()}
      />,
    );
    const dice = screen.getAllByText('登攀: 2d6 → 3, 5');
    expect(dice).toHaveLength(1);
    const before = screen.getByText('You need 8 or more.');
    const after = screen.getByText('3 + 5 = 8. You climb.');
    expect(
      before.compareDocumentPosition(dice[0]!) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(dice[0]!.compareDocumentPosition(after) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
