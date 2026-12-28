import { TEMPLATE_CHOICES, type Choice } from '@/chat/choices';
import { isStreaming, selectedCandidate } from '@/chat/edit';
import type { OfferedChoices } from '@/chat/types';
import { composerInputId } from '@/components/llm/workspace/composer-id';
import { t } from '@/i18n';
import { replaceFieldText } from '@/lib/insert-at-caret';
import { plotGuide, startConsult } from '@/store/chat/consult-start';
import { useChatStore } from '@/store/use-chat-store';
import { selectOfferedClosed, useChoiceDialogsStore } from '@/store/use-choice-dialogs-store';

export interface ChoicesControl {
  readonly root: readonly Choice[];
  readonly label: (choice: Choice) => string;
  readonly enabled: (choice: Choice) => boolean;
  readonly run: (choice: Choice) => void;
}

export function useChoices(chatId: string): ChoicesControl {
  const streaming = useChatStore((state) => {
    const chat = state.chats[chatId];
    return chat !== undefined && isStreaming(chat);
  });
  const enabled = (choice: Choice): boolean => choice.action.kind !== 'consult' || !streaming;
  const run = (choice: Choice): void => {
    const { action } = choice;
    if (action.kind === 'reply') fillInput(chatId, action.text);
    else if (action.plot === true) startConsult(chatId, 'story', plotGuide());
    else startConsult(chatId, action.use);
  };
  return { root: TEMPLATE_CHOICES, label: labelOf, enabled, run };
}

export function fillInput(chatId: string, text: string): void {
  const field = document.getElementById(composerInputId(chatId));
  if (!(field instanceof HTMLTextAreaElement) || !replaceFieldText(field, text)) {
    useChatStore.getState().setDraft(chatId, text);
  }
  if (field instanceof HTMLTextAreaElement) field.focus();
}

function labelOf(choice: Choice): string {
  const { action } = choice;
  if (action.kind !== 'consult') return choice.label;
  return action.plot === true ? t('llm.advisor.plot.name') : t(`llm.advisor.uses.${action.use}`);
}

export function useOffered(chatId: string): OfferedChoices | null {
  return useChatStore((state) => {
    const last = state.chats[chatId]?.messages.at(-1);
    return last?.role === 'assistant' ? (selectedCandidate(last)?.offered ?? null) : null;
  });
}

export function useShownOffered(chatId: string): OfferedChoices | null {
  const offered = useOffered(chatId);
  const closed = useChoiceDialogsStore(selectOfferedClosed(chatId));
  return offered !== null && offered !== closed ? offered : null;
}
