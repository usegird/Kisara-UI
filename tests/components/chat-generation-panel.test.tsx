// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { ChatGenerationPanel } from '@/components/llm/side-panel/ChatGenerationPanel';
import { useChatStore } from '@/store/use-chat-store';
import { useSettingsStore } from '@/store/use-settings-store';

import { chat } from '../helpers/llm';

beforeEach(() => {
  useChatStore.setState({ chats: {}, places: {}, saveStates: {}, pending: {}, drafts: {} });
  useChatStore.getState().put('c1', chat());
  useSettingsStore.setState({ llmParams: {} });
});

afterEach(cleanup);

const params = () => useSettingsStore.getState().llmParams;

describe('生成のタブ', () => {
  it('決めていない項目もつまみを出し、動かすとその値で決めたことにする', () => {
    render(<ChatGenerationPanel chatId="c1" />);
    const slider = screen.getByRole('slider', { name: 'temperature' });
    expect(params().temperature).toBeUndefined();
    fireEvent.change(slider, { target: { value: '0.4' } });
    expect(params().temperature).toBe(0.4);
  });

  it('つまみを押しただけでも決めたことにし、チェックを外すと決めないに戻す', () => {
    render(<ChatGenerationPanel chatId="c1" />);
    fireEvent.pointerDown(screen.getByRole('slider', { name: 'top_p' }));
    expect(params().top_p).toBe(1);
    fireEvent.click(screen.getByRole('checkbox', { name: 'top_pを決めないに戻す' }));
    expect(params().top_p).toBeUndefined();
  });

  it('top_k・min_p と繰り返しの抑制の 2 つを、top_p の下に別々の欄で出す', () => {
    render(<ChatGenerationPanel chatId="c1" />);
    const names = screen.getAllByRole('spinbutton').map((field) => field.id.split('-').at(-1));
    expect(names.slice(2, 7)).toEqual([
      'top_p',
      'top_k',
      'min_p',
      'repeat_penalty',
      'repetition_penalty',
    ]);
    fireEvent.click(screen.getByRole('checkbox', { name: 'repeat_penaltyを決める' }));
    fireEvent.change(screen.getByRole('spinbutton', { name: 'top_k' }), {
      target: { value: '20' },
    });
    expect(params()).toEqual({ top_k: 20, repeat_penalty: 1.1 });
  });

  it('停止の文字列は打ち込むと決めたことにする', () => {
    render(<ChatGenerationPanel chatId="c1" />);
    fireEvent.change(screen.getByRole('textbox', { name: 'stop' }), { target: { value: 'END' } });
    expect(params().stop).toEqual(['END']);
  });
});

describe('パラメタの末尾（モデル互換）', () => {
  it('stop の後ろに見出し「モデル互換」を置き、Web 検索の設定は置かない（機能のタブ）', () => {
    render(<ChatGenerationPanel chatId="c1" />);
    const stop = screen.getByRole('textbox', { name: 'stop' });
    const compat = screen.getByText('モデル互換');
    expect(stop.compareDocumentPosition(compat) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByText('Web 検索')).toBeNull();
  });

  it('システムメッセージをまとめるは既定で外し、スイッチで全体の設定を切り替える', () => {
    useSettingsStore.setState({ squashSystemMessages: false });
    render(<ChatGenerationPanel chatId="c1" />);
    const toggle = screen.getByRole('switch', { name: 'システムメッセージをまとめる' });
    expect(toggle.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(toggle);
    expect(useSettingsStore.getState().squashSystemMessages).toBe(true);
    useSettingsStore.setState({ squashSystemMessages: false });
  });
});
