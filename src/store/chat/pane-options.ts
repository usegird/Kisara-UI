import { needsOptions } from '@/graph/node-definition';
import { useDefinitionsStore } from '@/store/use-definitions-store';

const WAIT_LIMIT_MS = 10_000;
const PARALLEL = 6;

export async function ensureClassOptions(
  url: string,
  names: readonly string[],
  signal: AbortSignal,
): Promise<void> {
  const waiting = names.filter((name) => lacksOptions(url, name));
  if (waiting.length === 0) return;
  for (let at = 0; at < waiting.length; at += PARALLEL) {
    await settled(url, waiting.slice(at, at + PARALLEL), signal);
    if (signal.aborted) return;
  }
}

function lacksOptions(url: string, name: string): boolean {
  const definition = useDefinitionsStore.of(url).getState().definitions.get(name);
  return definition !== undefined && needsOptions(definition);
}

function isMissing(url: string, name: string): boolean {
  const { optionsErrors } = useDefinitionsStore.of(url).getState();
  return lacksOptions(url, name) && !optionsErrors.has(name);
}

function settled(url: string, names: readonly string[], signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const store = useDefinitionsStore.of(url);
    let ended = false;
    const finish = (): void => {
      clearTimeout(timer);
      unsubscribe();
      signal.removeEventListener('abort', finish);
      resolve();
    };
    const check = (): void => {
      if (ended && !names.some((name) => isMissing(url, name))) finish();
    };
    const timer = setTimeout(finish, WAIT_LIMIT_MS);
    const unsubscribe = store.subscribe(check);
    signal.addEventListener('abort', finish);
    if (signal.aborted) return finish();
    const { ensureOptions } = store.getState();
    void Promise.allSettled(names.map((name) => ensureOptions(url, name))).then(() => {
      ended = true;
      check();
    });
  });
}
