// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useChatLog } from '@/components/llm/workspace/use-chat-log';
import { useChatStore } from '@/store/use-chat-store';

import { chat, chatMessage } from '../helpers/llm';

const watchers = new Map<Element, () => void>();

beforeEach(() => {
  watchers.clear();
  vi.stubGlobal(
    'ResizeObserver',
    class {
      readonly #notify: () => void;
      #target: Element | null = null;
      constructor(notify: () => void) {
        this.#notify = notify;
      }
      observe(target: Element): void {
        this.#target = target;
        watchers.set(target, this.#notify);
      }
      disconnect(): void {
        if (this.#target !== null) watchers.delete(this.#target);
      }
    },
  );
  useChatStore.setState({ chats: { c1: chat([chatMessage('m1', 'user', ['a'])]) } });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  useChatStore.setState({ chats: {} });
});

function Log(): React.ReactElement {
  const { attachLog, onLogScroll } = useChatLog('c1');
  return <div role="log" ref={attachLog} onScroll={onLogScroll} />;
}

function shrink(top: number, height: number): number {
  const log = screen.getByRole('log');
  let shown = 600;
  Object.defineProperty(log, 'scrollHeight', { configurable: true, get: () => 800 });
  Object.defineProperty(log, 'clientHeight', { configurable: true, get: () => shown });
  log.scrollTop = top;
  fireEvent.scroll(log);
  shown = height;
  watchers.get(log)?.();
  return log.scrollTop;
}

describe('ログの高さが縮んだとき', () => {
  it('末尾を見ていれば末尾に合わせる', () => {
    render(<Log />);
    expect(shrink(200, 400)).toBe(800);
  });

  it('上へ戻って読んでいれば動かさない', () => {
    render(<Log />);
    expect(shrink(20, 400)).toBe(20);
  });

  it('外したら見張りをやめる', () => {
    const { unmount } = render(<Log />);
    const log = screen.getByRole('log');
    expect(watchers.has(log)).toBe(true);
    unmount();
    expect(watchers.has(log)).toBe(false);
  });
});
