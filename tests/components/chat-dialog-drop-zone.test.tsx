// @vitest-environment jsdom
import type { DragEndEvent } from '@dnd-kit/core';
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import type { DialogPlace } from '@/chat/lore';
import {
  bookItemOf,
  CHOICE_DRAG_ID,
  DIALOG_ATTRIBUTE,
} from '@/components/llm/workspace/chat-dialog-drag';
import { useAvatarDrag } from '@/components/llm/workspace/use-avatar-drag';
import { useChatStore } from '@/store/use-chat-store';
import { useSettingsStore } from '@/store/use-settings-store';

import { chat, outlineBook } from '../helpers/llm';

const BOX = { top: 100, left: 0, width: 200, height: 200, right: 200, bottom: 300 };

function showBook(place: DialogPlace): void {
  const book = { ...outlineBook(['One'], 0), id: 'a', name: 'A', dialog: { place } };
  useChatStore.setState({ chats: { c1: { ...chat([]), lorebooks: [book] } } });
}

function placeOutline(): void {
  const frame = document.createElement('div');
  frame.setAttribute(DIALOG_ATTRIBUTE, bookItemOf('a'));
  frame.getBoundingClientRect = () => ({ ...BOX, x: 0, y: 100, toJSON: () => BOX });
  document.body.append(frame);
}

function dropAt(y: number): DragEndEvent {
  return {
    active: {
      id: CHOICE_DRAG_ID,
      data: { current: {} },
      rect: { current: { initial: null, translated: null } },
    },
    over: {
      id: 'right',
      rect: { ...BOX, top: 0, height: 800, bottom: 800 },
      data: { current: {} },
      disabled: false,
    },
    activatorEvent: new MouseEvent('mousedown', { clientX: 10, clientY: 10 }),
    delta: { x: 0, y: y - 10 },
    collisions: null,
  };
}

afterEach(() => {
  cleanup();
  document.body.innerHTML = '';
  useSettingsStore.setState({ chatChoicePlace: 'right', chatTemplatesFirst: false });
  useChatStore.setState({ chats: {} });
});

describe('列の空いた所へ落とす', () => {
  it('いちばん近いダイアログの真ん中より上ならその上、下ならその下に置く', () => {
    useSettingsStore.setState({ chatChoicePlace: 'left', chatTemplatesFirst: false });
    showBook('right');
    placeOutline();
    const { result } = renderHook(() => useAvatarDrag('c1'));
    result.current.onDragEnd(dropAt(50));
    expect(useSettingsStore.getState().chatChoicePlace).toBe('right');
    expect(useSettingsStore.getState().chatTemplatesFirst).toBe(true);
    result.current.onDragEnd(dropAt(600));
    expect(useSettingsStore.getState().chatTemplatesFirst).toBe(false);
  });

  it('ほかのダイアログが無い置き場へ落としたら、置き場だけを変える', () => {
    useSettingsStore.setState({ chatChoicePlace: 'left', chatTemplatesFirst: false });
    showBook('top');
    placeOutline();
    const { result } = renderHook(() => useAvatarDrag('c1'));
    result.current.onDragEnd(dropAt(50));
    expect(useSettingsStore.getState().chatChoicePlace).toBe('right');
    expect(useSettingsStore.getState().chatTemplatesFirst).toBe(false);
  });
});
