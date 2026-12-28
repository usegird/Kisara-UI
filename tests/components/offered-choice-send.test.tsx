// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { Chat } from '@/chat/types';
import { ChoiceSlot } from '@/components/llm/choice/ChoiceSlot';
import { t } from '@/i18n';
import { useChatStore } from '@/store/use-chat-store';

import { chat, chatMessage } from '../helpers/llm';

const sendState = vi.hoisted((): { value: string } => ({ value: 'ready' }));

vi.mock('@/components/llm/workspace/use-send-state', () => ({
  useSendState: () => sendState.value,
}));

function offeredChat(): Chat {
  const reply = chatMessage('a1', 'assistant', ['A hall.']);
  const candidate = { ...reply.candidates[0]!, offered: { options: ['Left', 'Right'] } };
  return chat([chatMessage('u1', 'user', ['hi']), { ...reply, candidates: [candidate] }]);
}

const realSend = useChatStore.getState().send;

afterEach(() => {
  cleanup();
  useChatStore.setState({ send: realSend });
  sendState.value = 'ready';
  useChatStore.setState({ chats: {}, drafts: {} });
});

describe('LLM の選択肢を押す・写す', () => {
  it('送れる間は、押すとその文を入れて送る', () => {
    useChatStore.setState({ chats: { c1: offeredChat() } });
    const send = vi.fn();
    useChatStore.setState({ send });
    render(<ChoiceSlot chatId="c1" layout="list" />);
    fireEvent.click(screen.getByRole('button', { name: '2. Right' }));
    expect(useChatStore.getState().drafts.c1).toBe('2. Right');
    expect(send).toHaveBeenCalledWith('c1');
  });

  it('写すアイコンは送らずに入力欄に入れる', () => {
    useChatStore.setState({ chats: { c1: offeredChat() } });
    const send = vi.fn();
    useChatStore.setState({ send });
    render(<ChoiceSlot chatId="c1" layout="list" />);
    fireEvent.click(screen.getAllByRole('button', { name: t('llm.choice.copyToInput') })[0]!);
    expect(useChatStore.getState().drafts.c1).toBe('1. Left');
    expect(send).not.toHaveBeenCalled();
  });

  it('送れない間は、押しても入力欄に入れるだけ', () => {
    sendState.value = 'connect';
    useChatStore.setState({ chats: { c1: offeredChat() } });
    const send = vi.fn();
    useChatStore.setState({ send });
    render(<ChoiceSlot chatId="c1" layout="list" />);
    fireEvent.click(screen.getByRole('button', { name: '2. Right' }));
    expect(useChatStore.getState().drafts.c1).toBe('2. Right');
    expect(send).not.toHaveBeenCalled();
  });
});
