import type { ConsultGuide, ConsultUse } from '@/chat/consult';
import { consultContextText, consultGreeting } from '@/chat/consult-text';
import { selectedCandidate } from '@/chat/edit';
import type { Chat } from '@/chat/types';
import { t, type MessageKey } from '@/i18n';
import { attachAvatar } from '@/store/chat/attach-avatar';
import { useChatStore } from '@/store/use-chat-store';

const GREETING_TEXT: Readonly<Record<ConsultUse, MessageKey>> = {
  blank: 'llm.advisor.greeting.blank',
  research: 'llm.advisor.greeting.research',
  learn: 'llm.advisor.greeting.learn',
  story: 'llm.advisor.greeting.story',
  roleplay: 'llm.advisor.greeting.roleplay',
  game: 'llm.advisor.greeting.game',
};

const EXAMPLE_TEXT: readonly (readonly [MessageKey, MessageKey])[] = [
  ['llm.advisor.plot.greeting', 'llm.advisor.plot.example'],
  ['llm.advisor.greeting.blank', 'llm.advisor.example.blank'],
  ['llm.advisor.greeting.research', 'llm.advisor.example.research'],
  ['llm.advisor.greeting.learn', 'llm.advisor.example.learn'],
  ['llm.advisor.greeting.story', 'llm.advisor.example.story'],
  ['llm.advisor.greeting.roleplay', 'llm.advisor.example.roleplay'],
  ['llm.advisor.greeting.game', 'llm.advisor.example.game'],
  ['workflowChat.template.editFlow.greeting', 'workflowChat.template.editFlow.example'],
  ['workflowChat.template.consultPrompt.greeting', 'workflowChat.template.consultPrompt.example'],
];

export function startConsult(chatId: string, use: ConsultUse, guide?: ConsultGuide): void {
  const chat = useChatStore.getState().chats[chatId];
  if (chat === undefined) return;
  const visible = guide?.visible ?? t(GREETING_TEXT[use]);
  const context = consultContextText(chat, use, guide ?? null);
  useChatStore.getState().respondWith(chatId, [consultGreeting(visible, context)], 0, true);
  const started = useChatStore.getState().chats[chatId] !== chat;
  if (started && use === 'roleplay') void attachAvatar(chatId);
}

export function consultExampleOf(chat: Chat | undefined): string | null {
  const only = chat?.messages.length === 1 ? chat.messages[0] : undefined;
  if (only?.role !== 'assistant') return null;
  const content = selectedCandidate(only)?.content ?? '';
  const found = EXAMPLE_TEXT.find(([greeting]) => content.startsWith(t(greeting)));
  return found === undefined ? null : t(found[1]);
}

export function plotGuide(): ConsultGuide {
  return {
    use: 'story',
    visible: t('llm.advisor.plot.greeting'),
    guide: [
      t('llm.advisor.plot.instruction'),
      t('llm.advisor.plot.composition', { role: t('llm.advisor.plot.role') }),
    ].join('\n'),
    outline: true,
  };
}
