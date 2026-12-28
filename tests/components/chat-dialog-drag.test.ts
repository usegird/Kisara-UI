import type { ClientRect } from '@dnd-kit/core';
import { afterEach, describe, expect, it } from 'vitest';

import type { OwnLorebook } from '@/chat/lore';
import {
  bookDragIdOf,
  bookItemOf,
  CHOICE_DRAG_ID,
  dropOnDialog,
  nextDialogPoint,
  slotIdOf,
} from '@/components/llm/workspace/chat-dialog-drag';
import { collision } from '@/components/llm/workspace/chat-image-drag';
import { useChatStore } from '@/store/use-chat-store';
import { useSettingsStore } from '@/store/use-settings-store';

import { chat, outlineBook } from '../helpers/llm';

const rect = (top: number, height: number, left = 0, width = 100): ClientRect => ({
  top,
  left,
  width,
  height,
  right: left + width,
  bottom: top + height,
});

const book = (id: string, place: 'left' | 'right'): OwnLorebook => ({
  ...outlineBook(['One'], 0),
  id,
  name: id,
  dialog: { place },
});

afterEach(() => {
  useSettingsStore.setState({
    chatChoicePlace: 'right',
    chatTemplatesFirst: false,
    chatOfferedPlace: 'right',
  });
  useChatStore.setState({ chats: {} });
});

describe('ほかのダイアログの上へ落とす', () => {
  it('LLM の選択肢は相手の置き場へ移すだけ（順は持たない）。ほかを LLM の選択肢へ落とすとその置き場へ移す', () => {
    useChatStore.setState({ chats: { c1: { ...chat([]), lorebooks: [book('a', 'left')] } } });
    dropOnDialog('c1', 'offered', { item: bookItemOf('a'), rect: rect(100, 200) }, 150);
    expect(useSettingsStore.getState().chatOfferedPlace).toBe('left');
    expect(useSettingsStore.getState().chatTemplatesFirst).toBe(false);
    dropOnDialog('c1', 'choices', { item: 'offered', rect: rect(0, 50) }, 10);
    expect(useSettingsStore.getState().chatChoicePlace).toBe('left');
  });

  it('テンプレートは置き場を揃え、上半分ならその上、下半分ならその下', () => {
    useChatStore.setState({ chats: { c1: { ...chat([]), lorebooks: [book('a', 'right')] } } });
    useSettingsStore.setState({ chatChoicePlace: 'left' });
    const onto = { item: bookItemOf('a'), rect: rect(100, 200) };
    dropOnDialog('c1', 'choices', onto, 150);
    expect(useSettingsStore.getState().chatChoicePlace).toBe('right');
    expect(useSettingsStore.getState().chatTemplatesFirst).toBe(true);
    dropOnDialog('c1', 'choices', onto, 250);
    expect(useSettingsStore.getState().chatTemplatesFirst).toBe(false);
  });

  it('辞書どうしは置き場を揃えて、辞書の並びで相手の上・下へ動かす', () => {
    const books = [book('a', 'left'), book('b', 'right')];
    useChatStore.setState({ chats: { c1: { ...chat([]), lorebooks: books } } });
    dropOnDialog('c1', bookItemOf('a'), { item: bookItemOf('b'), rect: rect(100, 200) }, 250);
    const after = useChatStore.getState().chats.c1?.lorebooks ?? [];
    expect(after.map((item) => item.id)).toEqual(['b', 'a']);
    expect(after[1]?.dialog).toEqual({ place: 'right' });
  });
});

describe('キーボードでほかのダイアログの上・下へ跳ぶ', () => {
  it('同じ列のダイアログの上・下の点のうち、動く向きでいちばん近い所へ跳ぶ', () => {
    const slots = [rect(100, 200), rect(400, 200), rect(100, 200, 500)];
    expect(nextDialogPoint(slots, 50, 0, 1)?.y).toBe(150);
    expect(nextDialogPoint(slots, 50, 150, 1)?.y).toBe(250);
    expect(nextDialogPoint(slots, 50, 250, 1)?.y).toBe(450);
    expect(nextDialogPoint(slots, 50, 450, -1)?.y).toBe(250);
    expect(nextDialogPoint(slots, 50, 550, 1)).toBeNull();
  });
});

describe('当たり判定', () => {
  const args = (activeId: string, pointer: { x: number; y: number } | null) => {
    const rects = new Map<string, ClientRect>([
      ['right', rect(0, 1000)],
      [slotIdOf('choices'), rect(100, 200)],
      [slotIdOf(bookItemOf('a')), rect(400, 200)],
    ]);
    const containers = [...rects.keys()].map((id) => ({ id, rect: { current: rects.get(id) } }));
    return {
      active: { id: activeId },
      collisionRect: rect((pointer?.y ?? 450) - 10, 20, 40, 20),
      droppableRects: rects,
      droppableContainers: containers,
      pointerCoordinates: pointer,
    } as unknown as Parameters<typeof collision>[0];
  };

  it('ダイアログを運んでほかの上を指せばそのダイアログ、自分の上やほかでは置き場', () => {
    const ids = (found: ReturnType<typeof collision>): unknown[] => found.map((item) => item.id);
    const bookSlot = slotIdOf(bookItemOf('a'));
    expect(ids(collision(args(CHOICE_DRAG_ID, { x: 50, y: 450 })))).toEqual([bookSlot]);
    expect(ids(collision(args(CHOICE_DRAG_ID, { x: 50, y: 150 })))).toEqual(['right']);
    expect(ids(collision(args(bookDragIdOf('a'), { x: 50, y: 150 })))).toEqual([
      slotIdOf('choices'),
    ]);
    expect(ids(collision(args('chat-image', { x: 50, y: 450 })))).toEqual(['right']);
  });
});
