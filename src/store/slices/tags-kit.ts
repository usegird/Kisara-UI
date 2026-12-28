import {
  checkDictionaryName,
  dictionaryKey,
  isDefaultDictionary,
  orderDictionaries,
  serializeTagRows,
  type DictionaryNameError,
  type TagDictionary,
  type TagEntry,
  type TagSources,
} from '@/graph/tag-dictionary';
import type { TagsPort } from '@/port/tags';

export type TagCommitFailure = DictionaryNameError | 'not-loaded';

export interface TagChanges {
  readonly dictionaries: readonly TagDictionary[];
  readonly overrides: readonly TagEntry[] | null;
}

export interface WriteStep {
  readonly unchanged: () => Promise<boolean>;
  readonly run: () => Promise<void>;
  readonly apply: (sources: TagSources) => TagSources;
}

export function planCommit(
  state: TagSources,
  port: TagsPort,
  baseUrl: string,
  changes: TagChanges,
): readonly WriteStep[] | DictionaryNameError {
  const steps: WriteStep[] = [];
  for (const dictionary of changes.dictionaries) {
    const held = findDictionary(state, dictionary.name);
    const overwrite = isDefaultDictionary(dictionary.name) || held !== undefined;
    if (!overwrite) {
      const failure = checkDictionaryName(state.dictionaries, dictionary.name);
      if (failure !== null) return failure;
    }
    steps.push({
      unchanged: async () =>
        !overwrite ||
        sameRows(await port.fetchDictionary(baseUrl, dictionary.name, {}), held?.entries ?? null),
      run: () => port.saveDictionary(baseUrl, dictionary, overwrite, {}),
      apply: (sources) => ({
        ...sources,
        dictionaries: orderDictionaries([
          ...without(sources.dictionaries, dictionary.name),
          dictionary,
        ]),
      }),
    });
  }
  const { overrides } = changes;
  if (overrides !== null) {
    const heldOverrides = state.overrides;
    steps.push({
      unchanged: async () => sameRows(await port.fetchOverrides(baseUrl, {}), heldOverrides),
      run: () => port.saveOverrides(baseUrl, overrides, {}),
      apply: (sources) => ({ ...sources, overrides }),
    });
  }
  return steps;
}

function findDictionary(state: TagSources, name: string): TagDictionary | undefined {
  const key = dictionaryKey(name);
  return state.dictionaries.find((item) => dictionaryKey(item.name) === key);
}

function without(dictionaries: readonly TagDictionary[], name: string): TagDictionary[] {
  const key = dictionaryKey(name);
  return dictionaries.filter((item) => dictionaryKey(item.name) !== key);
}

function sameRows(latest: readonly TagEntry[] | null, held: readonly TagEntry[] | null): boolean {
  if (latest === null || held === null) return latest === held;
  return serializeTagRows(latest) === serializeTagRows(held);
}
