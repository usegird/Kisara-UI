import { create } from 'zustand';

import { parseDictionary, sameEntries, type Dictionary } from '@/chat/dictionary';
import type { DictionaryFileProblem } from '@/chat/dictionary-file';
import type { LoreEntry } from '@/chat/lore';
import { newShortId } from '@/lib/id';
import { omitKey } from '@/lib/own-key';
import {
  createLibraryTable,
  restoreOutcomeOf,
  type RestoreOutcome,
} from '@/store/kit/library-table';
import type { ChatTable } from '@/store/persist/chat-repo';

const dictionaryTable = createLibraryTable('dictionary');

export function installDictionaryTable(next: ChatTable | null): void {
  dictionaryTable.install(next);
}

interface AdoptResult {
  readonly dictionary: Dictionary;
  readonly added: boolean;
}

interface DictionariesState {
  readonly dictionaries: Readonly<Record<string, Dictionary>>;
  readonly loaded: boolean;
  readonly load: () => Promise<void>;
  readonly adopt: (name: string, entries: readonly LoreEntry[]) => AdoptResult;
  readonly create: (id: string, name: string, entries: readonly LoreEntry[]) => void;
  readonly reload: (id: string) => Promise<void>;
  readonly update: (
    id: string,
    patch: Partial<Pick<Dictionary, 'name' | 'entries' | 'scanDepth'>>,
  ) => void;
  readonly remove: (id: string) => void;
  readonly restore: (dictionary: Dictionary) => RestoreOutcome;
}

export const useDictionariesStore = create<DictionariesState>()((set, get) => {
  const put = (dictionary: Dictionary, checked = true): void => {
    const expected = checked ? (get().dictionaries[dictionary.id]?.updatedAt ?? null) : null;
    set({ dictionaries: { ...get().dictionaries, [dictionary.id]: dictionary } });
    dictionaryTable.write({
      id: dictionary.id,
      value: dictionary,
      expected,
      name: dictionary.name,
      latest: () => get().dictionaries[dictionary.id],
    });
  };

  return {
    dictionaries: {},
    loaded: false,

    load: async () => {
      const found = await dictionaryTable.loadAll(parseDictionary, (item) => item.id);
      const dictionaries = { ...found, ...get().dictionaries };
      set({ dictionaries, loaded: true });
    },

    adopt: (name, entries) => {
      const same = Object.values(get().dictionaries).find((item) =>
        sameEntries(item.entries, entries),
      );
      if (same !== undefined) return { dictionary: same, added: false };
      const now = Date.now();
      const dictionary: Dictionary = {
        id: newShortId(),
        name,
        entries,
        createdAt: now,
        updatedAt: now,
      };
      put(dictionary);
      return { dictionary, added: true };
    },

    create: (id, name, entries) => {
      const now = Date.now();
      put({ id, name, entries, createdAt: now, updatedAt: now });
    },

    reload: async (id) => {
      let stored: Dictionary | null = null;
      try {
        stored = parseDictionary(await dictionaryTable.table().get(id));
      } catch {
      }
      const local = get().dictionaries[id];
      if (stored === null || (local !== undefined && local.updatedAt >= stored.updatedAt)) return;
      set({ dictionaries: { ...get().dictionaries, [id]: stored } });
    },

    update: (id, patch) => {
      const dictionary = get().dictionaries[id];
      if (dictionary !== undefined) put({ ...dictionary, ...patch, updatedAt: Date.now() });
    },

    remove: (id) => {
      set({ dictionaries: omitKey(get().dictionaries, id) });
      dictionaryTable.remove(id);
    },

    restore: (dictionary) => {
      const outcome = restoreOutcomeOf(get().dictionaries[dictionary.id], dictionary);
      if (outcome !== null) put(dictionary, false);
      return outcome;
    },
  };
});

export type DictionaryImport =
  | { readonly kind: 'added' | 'existing'; readonly name: string; readonly count: number }
  | { readonly kind: 'error'; readonly fileName: string; readonly problem: DictionaryFileProblem };
