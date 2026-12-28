import { sentMessagesOf } from '@/chat/chat-sources';
import { selectedCandidate } from '@/chat/edit';
import type { Chat } from '@/chat/types';

const SENT_ID: Readonly<Record<string, string>> = {
  chatHistory: 'sessionHistory',
  currentInput: 'messageToSend',
  additionalInfo: 'dictionaryHits',
  personaDescription: 'userProfile',
  charDescription: 'characterDescription',
  charPersonality: 'personalitySummary',
  scenario: 'currentSituation',
};

export const sentId = (id: string): string => SENT_ID[id] ?? id;

export const CONSULT_USES = ['blank', 'research', 'learn', 'story', 'roleplay', 'game'] as const;

export type ConsultUse = (typeof CONSULT_USES)[number];

export function usesCard(use: ConsultUse): boolean {
  return use !== 'research' && use !== 'learn';
}

export interface ConsultGuide {
  readonly use: ConsultUse;
  readonly visible: string;
  readonly guide: string;
  readonly outline: boolean;
}

export const CONTEXT_FENCE = 'kisara-context';

const CONTEXT_BLOCK = /^`{3,}kisara-context$/mu;

export function isConsulting(chat: Chat): boolean {
  return sentMessagesOf(chat).some(
    (message) =>
      message.role === 'assistant' && CONTEXT_BLOCK.test(selectedCandidate(message)?.content ?? ''),
  );
}
