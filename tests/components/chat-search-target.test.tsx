// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useSearchTarget } from '@/components/llm/workspace/use-search-target';
import { useChatSearchStore } from '@/store/use-chat-search-store';

const IDS = Array.from({ length: 100 }, (_, at) => `m${String(at)}`);
const root = document.createElement('div');
const scrolled: (string | undefined)[] = [];
const onReveal = vi.fn();

beforeEach(() => {
  document.body.append(root);
  Element.prototype.scrollIntoView = function scroll(this: HTMLElement): void {
    scrolled.push(this.dataset.messageId);
  };
  Element.prototype.animate = vi.fn();
});

afterEach(() => {
  cleanup();
  root.remove();
  scrolled.length = 0;
  onReveal.mockClear();
  useChatSearchStore.getState().setTarget(null);
});

function draw(start: number, end: number): void {
  root.replaceChildren(
    ...IDS.slice(start, end).map((id) => {
      const item = document.createElement('article');
      item.dataset.messageId = id;
      item.tabIndex = 0;
      return item;
    }),
  );
}

function setup(): { readonly around: number[] } {
  const around: number[] = [];
  draw(80, 100);
  renderHook(() => {
    const [[start, end], setRange] = useState<readonly [number, number]>([80, 100]);
    const showAround = (index: number): void => {
      around.push(index);
      draw(index - 10, index + 10);
      setRange([index - 10, index + 10]);
    };
    useSearchTarget({ chatId: 'c1', ids: IDS, start, end, root, showAround, onReveal });
  });
  return { around };
}

const aim = (chatId: string, messageId: string): void =>
  act(() => useChatSearchStore.getState().setTarget({ chatId, messageId }));

describe('useSearchTarget', () => {
  it('描いていない発言は、1 回だけ描き直してから送り、送る先を空にする', () => {
    const { around } = setup();
    aim('c1', 'm50');
    expect(around).toEqual([50]);
    expect(scrolled).toEqual(['m50']);
    expect((document.activeElement as HTMLElement).dataset.messageId).toBe('m50');
    expect(onReveal).toHaveBeenCalledTimes(1);
    expect(useChatSearchStore.getState().target).toBeNull();
  });

  it('描いてある発言は、描き直さずに送る', () => {
    const { around } = setup();
    aim('c1', 'm90');
    expect(around).toEqual([]);
    expect(scrolled).toEqual(['m90']);
  });

  it('消えた発言なら送らずに終え、ほかの会話の送る先には触らない', () => {
    setup();
    aim('c1', 'gone');
    expect(useChatSearchStore.getState().target).toBeNull();
    aim('c2', 'm90');
    expect(useChatSearchStore.getState().target).not.toBeNull();
    expect(scrolled).toEqual([]);
  });
});
