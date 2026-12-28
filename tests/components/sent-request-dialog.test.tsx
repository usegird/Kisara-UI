// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { MessageReceivedButton } from '@/components/llm/message/ReceivedDialog';
import {
  CallSentRequestButton,
  MessageSentRequestButton,
} from '@/components/llm/message/SentRequestDialog';
import { useChatStore } from '@/store/use-chat-store';
import { useReceivedStore } from '@/store/use-received-store';
import { callRequestKey, useSentRequestsStore } from '@/store/use-sent-requests-store';

import { LEAK_ALLOWANCE, LEAK_ROUNDS, leakWatch } from '../helpers/leak';
import { chat, chatMessage } from '../helpers/llm';

afterEach(() => {
  cleanup();
  useSentRequestsStore.setState({ byKey: {} });
  useReceivedStore.setState({ byKey: {} });
  useChatStore.setState({ chats: {} });
});

const IMAGE = `data:image/png;base64,${'A'.repeat(200)}`;

function sent(id: number, model: string, content: unknown, key: string): void {
  const body = JSON.stringify({ model, messages: [{ role: 'user', content }] });
  useSentRequestsStore.setState((state) => ({
    byKey: { ...state.byKey, [key]: [...(state.byKey[key] ?? []), { id, at: 0, model, body }] },
  }));
}

async function open(button: HTMLElement, name = '送った中身'): Promise<HTMLElement> {
  await act(async () => {
    fireEvent.click(button);
    await Promise.resolve();
  });
  return screen.findByRole('dialog', { name });
}

const openButton = () => screen.getByRole('button', { name: '送った生データを表示' });
const bodyOf = (dialog: HTMLElement) => dialog.querySelector('pre')?.textContent ?? '';

describe('発言の送った中身のアイコン', () => {
  function setReply(selected: number): void {
    const messages = [
      chatMessage('u1', 'user', ['q']),
      chatMessage('a1', 'assistant', ['first', 'second'], selected),
    ];
    useChatStore.setState({ chats: { c1: chat(messages) } });
  }

  it('続く応答の候補ごとに送った要求を出し、既定は選んでいる候補。data URL は縮める', async () => {
    setReply(1);
    sent(1, 'for-first', [{ type: 'image_url', image_url: { url: IMAGE } }], 'c1/a1/0');
    sent(2, 'for-second', 'q', 'c1/a1/1');
    sent(3, 'elsewhere', 'other', 'c1/a9/0');
    render(<MessageSentRequestButton chatId="c1" messageId="u1" className="" />);
    const dialog = await open(openButton());
    expect(bodyOf(dialog)).toContain('"model": "for-second"');
    const choice = within(dialog).getByRole('combobox', { name: '出す候補' });
    const values = [...choice.querySelectorAll('option')].map((option) => option.value);
    expect(values).toEqual(['0', '1']);
    fireEvent.change(choice, { target: { value: '0' } });
    expect(bodyOf(dialog)).toContain('"model": "for-first"');
    expect(bodyOf(dialog)).toContain('(222 chars)');
    expect(bodyOf(dialog)).not.toContain('A'.repeat(100));
  });

  it('同じ候補で繰り返し送った回を ‹ › で切り替え、読んでいる間に次の回が届いても替えない', async () => {
    setReply(0);
    sent(1, 'round-1', 'q', 'c1/a1/0');
    sent(2, 'round-2', 'q', 'c1/a1/0');
    render(<MessageSentRequestButton chatId="c1" messageId="u1" className="" />);
    const dialog = await open(openButton());
    const button = (name: string) =>
      within(dialog).getByRole<HTMLButtonElement>('button', { name });

    expect(bodyOf(dialog)).toContain('"model": "round-2"');
    expect(within(dialog).getByLabelText('2 回目 / 全 2 回').textContent).toBe('2/2');
    expect(button('次の回').disabled).toBe(true);
    expect(within(dialog).queryByRole('combobox')).toBeNull();

    act(() => sent(3, 'round-3', 'q', 'c1/a1/0'));
    expect(bodyOf(dialog)).toContain('"model": "round-2"');
    fireEvent.click(button('次の回'));
    expect(bodyOf(dialog)).toContain('"model": "round-3"');
    fireEvent.click(button('前の回'));
    fireEvent.click(button('前の回'));
    expect(bodyOf(dialog)).toContain('"model": "round-1"');
    expect(button('前の回').disabled).toBe(true);
  });

  it('1 回しか送っていなければ、切り替えを出さない', async () => {
    setReply(0);
    sent(1, 'only', 'q', 'c1/a1/0');
    render(<MessageSentRequestButton chatId="c1" messageId="u1" className="" />);
    const dialog = await open(openButton());
    expect(within(dialog).queryByRole('button', { name: '次の回' })).toBeNull();
  });

  it('受け取った中身も、同じ候補の回を ‹ › で切り替える', async () => {
    setReply(0);
    useReceivedStore.getState().add('c1/a1/0', 'data: 1', 0);
    useReceivedStore.getState().add('c1/a1/0', 'data: 2', 0);
    render(<MessageReceivedButton chatId="c1" messageId="a1" className="" />);
    const opener = screen.getByRole('button', { name: '受け取った生データを表示' });
    const dialog = await open(opener, '受け取った中身');
    expect(bodyOf(dialog)).toBe('data: 2');
    fireEvent.click(within(dialog).getByRole('button', { name: '前の回' }));
    expect(bodyOf(dialog)).toBe('data: 1');
  });

  it('このページで送っていない発言と、応答の発言にはアイコンを出さない', () => {
    setReply(0);
    sent(1, 'elsewhere', 'other', 'c1/a9/0');
    render(<MessageSentRequestButton chatId="c1" messageId="u1" className="" />);
    render(<MessageSentRequestButton chatId="c1" messageId="a1" className="" />);
    expect(screen.queryByRole('button', { name: '送った生データを表示' })).toBeNull();
  });

  it('開け閉めを繰り返しても、閉じたダイアログを残さない', async () => {
    setReply(0);
    sent(1, 'model', 'hi', 'c1/a1/0');
    render(<MessageSentRequestButton chatId="c1" messageId="u1" className="" />);
    const leak = leakWatch();
    for (let round = 0; round < LEAK_ROUNDS; round += 1) {
      const dialog = await open(openButton());
      leak.watch(dialog);
      await act(async () => {
        fireEvent.click(within(dialog).getByRole('button', { name: '閉じる' }));
        await Promise.resolve();
      });
    }
    expect(await leak.survivors()).toBeLessThanOrEqual(LEAK_ALLOWANCE);
  });
});

describe('呼び出しの欄の送った中身のアイコン', () => {
  it('作らせたときに送った要求を出し、作らせていない呼び出しにはアイコンを出さない', async () => {
    sent(1, 'for-call', 'q', callRequestKey('c1', 'call_a'));
    render(<CallSentRequestButton chatId="c1" callId="call_b" className="" />);
    expect(screen.queryByRole('button', { name: '送った生データを表示' })).toBeNull();
    cleanup();
    render(<CallSentRequestButton chatId="c1" callId="call_a" className="" />);
    const dialog = await open(openButton());
    expect(bodyOf(dialog)).toContain('"model": "for-call"');
  });
});
