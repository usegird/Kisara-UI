import { create } from 'zustand';

import { sharedDictionaryIdsOf } from '@/chat/chat-sources';
import type { CommandNote } from '@/chat/command-note';
import { withCommandNote } from '@/chat/commands';
import { endpointOf } from '@/chat/connection-profile';
import { pendingRollIds } from '@/chat/dice-roll';
import type { Dictionary } from '@/chat/dictionary';
import type { LoreEntry } from '@/chat/lore';
import { entryTitle } from '@/chat/outline';
import { applyEdit, editTargetOf, type EditChange } from '@/chat/prompt-edit';
import { withoutDate } from '@/chat/prompt-edit-dictionary';
import {
  lastMessageAsksToRemember,
  parseRemembered,
  rememberMessages,
  type RememberRequest,
} from '@/chat/remember';
import { buildSummaryRequest } from '@/chat/request';
import { MEMORY_BOOK, MEMORY_BOOK_ID } from '@/chat/reserved-book';
import { textWithDelta } from '@/chat/stream-receive';
import { calibration } from '@/chat/tokens';
import { lastToolCalls } from '@/chat/tool-calls';
import type { Chat } from '@/chat/types';
import { newShortId } from '@/lib/id';
import { omitKey } from '@/lib/own-key';
import type { LlmFailure, LlmResult } from '@/port/llm-port';
import { editContextOf, todayText } from '@/store/chat/edit-context';
import { currentLlmTarget, learnOverflow } from '@/store/chat/llm-target';
import { llmPort } from '@/store/ports/llm-port';
import { currentSummaryLimit, sourcesOf, useChatStore } from '@/store/use-chat-store';
import { useDictionariesStore } from '@/store/use-dictionaries-store';
import { useLlmProfilesStore } from '@/store/use-llm-profiles-store';
import { useSettingsStore } from '@/store/use-settings-store';

type ChatMemoryState =
  { readonly kind: 'running' } | { readonly kind: 'failed'; readonly failure: LlmFailure };

interface MemoryUndo {
  readonly noteId: string;
  readonly before: readonly LoreEntry[] | null;
  readonly written: readonly LoreEntry[];
  readonly enabled: boolean;
}

interface ChatMemoryStoreState {
  readonly states: Readonly<Record<string, ChatMemoryState>>;
  readonly undos: Readonly<Record<string, MemoryUndo>>;
  readonly remember: (chatId: string, request: RememberRequest) => Promise<void>;
  readonly undo: (chatId: string, noteId: string) => void;
  readonly clearFailure: (chatId: string) => void;
}

const queues = new Map<string, Promise<void>>();

export const useChatMemoryStore = create<ChatMemoryStoreState>()((set, get) => {
  const put = (chatId: string, state: ChatMemoryState | null): void => {
    const { states } = get();
    set({ states: state === null ? omitKey(states, chatId) : { ...states, [chatId]: state } });
  };

  const run = async (
    chatId: string,
    request: RememberRequest,
    afterId: string | null,
  ): Promise<void> => {
    const chat = useChatStore.getState().chats[chatId];
    if (chat === undefined) return;
    put(chatId, { kind: 'running' });
    await useDictionariesStore.getState().reload(MEMORY_BOOK_ID);
    const entries = storedMemory()?.entries ?? [];
    const received = await requestRemembered(chat, entries, request);
    await useDictionariesStore.getState().reload(MEMORY_BOOK_ID);
    const current = useChatStore.getState().chats[chatId];
    const changes = received.ok ? parseRemembered(received.value, entries) : null;
    if (changes === null) {
      const failure: LlmFailure = received.ok ? { kind: 'bad-response' } : received.failure;
      put(chatId, current === undefined ? null : { kind: 'failed', failure });
      return;
    }
    put(chatId, null);
    if (current === undefined) return;
    const undo = writeMemory(chatId, current, changes, afterId);
    if (undo !== null) set({ undos: { ...get().undos, [chatId]: undo } });
  };

  return {
    states: {},
    undos: {},

    remember: (chatId, request) => {
      const afterId = useChatStore.getState().chats[chatId]?.messages.at(-1)?.id ?? null;
      const next = (queues.get(chatId) ?? Promise.resolve()).then(() =>
        run(chatId, request, afterId),
      );
      queues.set(chatId, next);
      return next.finally(() => {
        if (queues.get(chatId) === next) queues.delete(chatId);
      });
    },

    undo: (chatId, noteId) => {
      const chat = useChatStore.getState().chats[chatId];
      const undo = get().undos[chatId];
      if (chat === undefined || undo === undefined) return;
      if (!canUndoMemory(storedMemory(), undo, noteId)) return;
      const { before } = undo;
      const dictionaries = useDictionariesStore.getState();
      if (before === null) dictionaries.remove(MEMORY_BOOK_ID);
      else dictionaries.update(MEMORY_BOOK_ID, { entries: before });
      const commandNotes = chat.commandNotes?.filter(
        (note) => note.kind !== 'remembered' || note.id !== noteId,
      );
      const ids = sharedDictionaryIdsOf(chat).filter(
        (id) => !undo.enabled || id !== MEMORY_BOOK_ID,
      );
      useChatStore.getState().update(chatId, {
        sharedDictionaryIds: ids.length > 0 ? ids : undefined,
        commandNotes,
      });
      set({ undos: omitKey(get().undos, chatId) });
    },

    clearFailure: (chatId) => {
      if (get().states[chatId]?.kind === 'failed') put(chatId, null);
    },
  };
});

export function canUndoMemory(
  memory: Dictionary | undefined,
  undo: MemoryUndo | undefined,
  noteId: string,
): boolean {
  return memory !== undefined && undo?.noteId === noteId && memory.entries === undo.written;
}

function storedMemory(): Dictionary | undefined {
  return useDictionariesStore.getState().dictionaries[MEMORY_BOOK_ID];
}

export function rememberAfterReply(chatId: string, chat: Chat): void {
  if (!useSettingsStore.getState().chatPromptEditTools) return;
  const waiting = lastToolCalls(chat).some((call) => call.state.kind === 'waiting');
  if (waiting || pendingRollIds(chat).length > 0) return;
  if (!lastMessageAsksToRemember(chat)) return;
  const afterId = chat.messages.at(-1)?.id;
  const done = chat.commandNotes?.some(
    (note) =>
      note.afterId === afterId &&
      (note.kind === 'remembered' || note.kind === 'nothing-to-remember'),
  );
  if (done !== true) void useChatMemoryStore.getState().remember(chatId, { kind: 'message' });
}

async function requestRemembered(
  chat: Chat,
  entries: readonly LoreEntry[],
  request: RememberRequest,
): Promise<LlmResult<string>> {
  const target = currentLlmTarget();
  const profile = useLlmProfilesStore
    .getState()
    .profiles.find((item) => item.id === target.profileId);
  if (profile === undefined || target.model.trim().length === 0) {
    return { ok: false, failure: { kind: 'not-found' } };
  }
  const sources = sourcesOf(chat);
  const { ratio } = calibration(chat, chat.prompt, sources);
  const messages = rememberMessages(
    { chat, entries, sources, request, today: todayText(new Date()) },
    { limit: currentSummaryLimit(), ratio },
  );
  let text = '';
  const result = await llmPort().streamChat(
    endpointOf(profile),
    buildSummaryRequest(messages, {
      model: target.model,
      params: useSettingsStore.getState().llmParams,
    }),
    {
      onEvent: (event) => {
        if (event.kind === 'delta') text = textWithDelta(text, event);
      },
      signal: new AbortController().signal,
    },
  );
  if (result.ok) return { ok: true, value: text };
  learnOverflow(target, result.failure);
  return result;
}

function writeMemory(
  chatId: string,
  chat: Chat,
  changes: readonly EditChange[],
  afterId: string | null,
): MemoryUndo | null {
  const stored = storedMemory();
  const book: Dictionary = stored ?? {
    id: MEMORY_BOOK_ID,
    name: MEMORY_BOOK,
    entries: [],
    createdAt: 0,
    updatedAt: 0,
  };
  const result = applyEdit(
    editTargetOf(chat, [book]),
    { title: '', changes },
    editContextOf(chat, () => null),
  );
  const skipped = new Set(result.skips.map((skip) => skip.at));
  const titles = changes.flatMap((change, at) =>
    skipped.has(at) || change.target !== 'dictionary' ? [] : [titleOf(change)],
  );
  const { update } = useChatStore.getState();
  if (titles.length === 0) {
    const note: CommandNote = { kind: 'nothing-to-remember', afterId };
    update(chatId, { commandNotes: withCommandNote(chat, note).commandNotes });
    return null;
  }
  const noteId = newShortId();
  const note: CommandNote = { kind: 'remembered', afterId, id: noteId, titles };
  const written = result.next.globals[0]?.entries ?? [];
  const dictionaries = useDictionariesStore.getState();
  if (stored === undefined) dictionaries.create(MEMORY_BOOK_ID, MEMORY_BOOK, written);
  else dictionaries.update(MEMORY_BOOK_ID, { entries: written });
  const ids = sharedDictionaryIdsOf(chat);
  const enabled = !ids.includes(MEMORY_BOOK_ID);
  update(chatId, {
    sharedDictionaryIds: enabled ? [...ids, MEMORY_BOOK_ID] : ids,
    commandNotes: withCommandNote(chat, note).commandNotes,
  });
  return { noteId, before: stored?.entries ?? null, written, enabled };
}

function titleOf(change: Extract<EditChange, { target: 'dictionary' }>): string {
  const { comment = '', content = '' } = change;
  return comment.length > 0 || change.current.length === 0
    ? entryTitle({ comment, content })
    : withoutDate(change.current);
}
