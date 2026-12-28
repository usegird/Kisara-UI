import { cardComposition, characterView, EMPTY_CHARACTER } from '@/chat/card';
import { greetingMessage } from '@/chat/card-greeting';
import { CARD_FILE_MAX_BYTES, readCard } from '@/chat/card-read';
import { characterOf, chatNameSources } from '@/chat/chat-sources';
import { NO_SOURCES } from '@/chat/macros';
import { defaultComposition, type CharacterFields } from '@/chat/types';
import { newShortId } from '@/lib/id';
import { readFileBytes } from '@/lib/read-file';
import { uniqueName } from '@/lib/unique-name';
import { useChatSidePanelStore } from '@/store/use-chat-side-panel-store';
import { useChatStore } from '@/store/use-chat-store';
import { presetLorebook, usePresetsStore } from '@/store/use-presets-store';
import { useTabsStore } from '@/store/use-tabs-store';

const DEFAULT_PERSONA = { name: NO_SOURCES.userName, description: '' };

export async function openCardFile(file: File): Promise<boolean> {
  const bytes = await readFileBytes(file, CARD_FILE_MAX_BYTES);
  if (bytes === null) return false;
  const read = readCard(bytes);
  if (read === null) return false;
  const preset = await usePresetsStore.getState().addCard(read.card, read.png ? file : null);
  const view = characterView(preset.fields, presetLorebook(preset));

  const chats = useChatStore.getState();
  const chatId = chats.add();
  const chat = useChatStore.getState().chats[chatId];
  if (chat === undefined) return true;
  const greeting = greetingMessage(view, newShortId(), chatNameSources(view, null));
  chats.put(
    chatId,
    {
      ...chat,
      name: view.name,
      presetName: preset.name,
      character: preset.fields,
      lorebooks: preset.lorebooks,
      imageId: preset.imageId,
      persona: DEFAULT_PERSONA,
      prompt: cardComposition(view),
      messages: greeting === null ? [] : [greeting],
    },
    useChatStore.getState().places[chatId],
  );
  useTabsStore.getState().openExistingChat(chatId);
  useChatSidePanelStore.getState().setTab('prompt');
  useChatSidePanelStore.getState().requestExpand(chatId);
  return true;
}

export function linkPreset(chatId: string, presetId: string): void {
  const preset = usePresetsStore.getState().presets[presetId];
  const persona = useChatStore.getState().chats[chatId]?.persona ?? null;
  if (preset === undefined) return;
  useChatStore.getState().update(chatId, {
    presetName: preset.name,
    character: preset.fields,
    lorebooks: preset.lorebooks,
    imageId: preset.imageId,
    persona: persona ?? DEFAULT_PERSONA,
    prompt: cardComposition(characterView(preset.fields, presetLorebook(preset))),
  });
  useChatSidePanelStore.getState().requestExpand(chatId);
}

export function editCharacter(chatId: string, patch: Partial<CharacterFields>): void {
  replaceCharacter(chatId, (current) => ({ ...current, ...patch }));
}

function replaceCharacter(
  chatId: string,
  edit: (current: CharacterFields) => CharacterFields,
): void {
  const chat = useChatStore.getState().chats[chatId];
  if (chat === undefined) return;
  const current = characterOf(chat) ?? EMPTY_CHARACTER;
  useChatStore.getState().update(chatId, { character: edit(current) });
}

type LinkCardResult = 'linked' | 'not-card' | 'too-large';

export async function linkCardFile(chatId: string, file: File): Promise<LinkCardResult> {
  const bytes = await readFileBytes(file, CARD_FILE_MAX_BYTES);
  if (bytes === null) return 'too-large';
  const read = readCard(bytes);
  if (read === null) return 'not-card';
  const preset = await usePresetsStore.getState().addCard(read.card, read.png ? file : null);
  linkPreset(chatId, preset.id);
  return 'linked';
}

export function freePresetName(base: string): string {
  return uniqueName(
    base,
    Object.values(usePresetsStore.getState().presets).map((item) => item.name),
  );
}

export function setPresetName(chatId: string, name: string | null): void {
  useChatStore.getState().update(chatId, { presetName: name });
}

export function resetPrompt(chatId: string): void {
  useChatStore.getState().update(chatId, {
    presetName: null,
    character: null,
    prompt: defaultComposition(),
  });
}
