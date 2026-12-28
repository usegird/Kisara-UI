import { changeOnDetach, changesOnRemove, type ForkChange, type ForkMeta } from '@/chat/fork-tree';
import { BROWSER_PLACE, type Chat } from '@/chat/types';
import { t } from '@/i18n';
import { uniqueName } from '@/lib/unique-name';
import { openElsewhere } from '@/store/persist/chat-locks';
import { flushChat } from '@/store/persist/chat-persist';
import {
  BrokenChatError,
  isFullError,
  listChatsIn,
  loadChatFrom,
  saveChatTo,
} from '@/store/persist/chat-repo';
import { useChatLibraryStore } from '@/store/use-chat-library-store';
import { useChatStore } from '@/store/use-chat-store';

const NAME_MARK = '\u0000';
const TRAILING_NUMBER = /^(?: \d+)?$/;

export async function forkNameOf(base: string): Promise<string> {
  const metas = await listChatsIn(BROWSER_PLACE);
  const open = Object.values(useChatStore.getState().chats);
  const taken = [...metas, ...open].map((item) => item.name);
  return uniqueName(t('llm.chat.forkName', { name: withoutForkName(base) }), taken);
}

function withoutForkName(name: string): string {
  const [before = '', after = ''] = t('llm.chat.forkName', { name: NAME_MARK }).split(NAME_MARK);
  const end = name.lastIndexOf(after);
  if (after.length === 0 || end <= before.length || !name.startsWith(before)) return name;
  if (!TRAILING_NUMBER.test(name.slice(end + after.length))) return name;
  return name.slice(before.length, end);
}

export async function forkChangesOnDelete(id: string): Promise<ForkChange[]> {
  return changesOnRemove(await forkMetas(), id);
}

type ForkResult = 'done' | 'elsewhere' | 'broken' | 'full' | 'failed';

export async function detachFork(id: string): Promise<ForkResult> {
  let change: ForkChange | null;
  try {
    change = changeOnDetach(await forkMetas(), id);
  } catch {
    return 'failed';
  }
  if (change === null) return 'done';
  const result = await writeForkChange(change);
  useChatLibraryStore.getState().refresh();
  return result;
}

export async function writeForkChange(change: ForkChange): Promise<ForkResult> {
  const { id, forkedFrom, updatedAt } = change;
  const { chats, places, put } = useChatStore.getState();
  const open = chats[id];
  if (open !== undefined) {
    put(id, { ...open, forkedFrom, updatedAt }, places[id]);
    await flushChat(id);
    return 'done';
  }
  if (await openElsewhere(id)) return 'elsewhere';
  try {
    const chat: Chat | null = await loadChatFrom(id, BROWSER_PLACE);
    if (chat === null) return 'failed';
    await saveChatTo(id, { ...chat, forkedFrom, updatedAt }, BROWSER_PLACE);
  } catch (error) {
    if (error instanceof BrokenChatError) return 'broken';
    return isFullError(error, BROWSER_PLACE) ? 'full' : 'failed';
  }
  return 'done';
}

async function forkMetas(): Promise<ForkMeta[]> {
  const { chats } = useChatStore.getState();
  return (await listChatsIn(BROWSER_PLACE)).map((meta) => {
    const open = chats[meta.id];
    if (open === undefined) return meta;
    return { id: meta.id, forkedFrom: open.forkedFrom, updatedAt: open.updatedAt };
  });
}
