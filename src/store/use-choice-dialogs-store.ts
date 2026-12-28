import { create } from 'zustand';

import type { OfferedChoices } from '@/chat/types';
import { setOwn } from '@/lib/own-key';

interface ChoiceDialogsState {
  readonly offeredClosed: Readonly<Record<string, OfferedChoices>>;
  readonly closeOffered: (chatId: string, offered: OfferedChoices) => void;
  readonly openBooks: Readonly<Record<string, readonly string[]>>;
  readonly setOpenBooks: (chatId: string, ids: readonly string[]) => void;
}

export const useChoiceDialogsStore = create<ChoiceDialogsState>()((set) => ({
  offeredClosed: {},
  closeOffered: (chatId, offered) =>
    set((state) => {
      const offeredClosed = { ...state.offeredClosed };
      setOwn(offeredClosed, chatId, offered);
      return { offeredClosed };
    }),
  openBooks: {},
  setOpenBooks: (chatId, ids) =>
    set((state) => {
      const openBooks = { ...state.openBooks };
      setOwn(openBooks, chatId, ids);
      return { openBooks };
    }),
}));

export function selectOfferedClosed(
  chatId: string,
): (state: ChoiceDialogsState) => OfferedChoices | null {
  return (state) => state.offeredClosed[chatId] ?? null;
}

const NO_BOOKS: readonly string[] = [];

export function selectOpenBooks(chatId: string): (state: ChoiceDialogsState) => readonly string[] {
  return (state) => state.openBooks[chatId] ?? NO_BOOKS;
}
