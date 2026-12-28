export const LIST_RETRY_GAP_MS = 10_000;

type ListRetry = (baseUrl: string) => void;

const retries = new Map<string, ListRetry>();
const lastRetry = new Map<string, number>();

export function registerListRetry(name: string, retry: ListRetry): void {
  retries.set(name, retry);
}

export function retryFailedLists(baseUrl: string, now: number): void {
  for (const [name, retry] of retries) {
    const last = lastRetry.get(name);
    if (last !== undefined && now - last < LIST_RETRY_GAP_MS) continue;
    lastRetry.set(name, now);
    retry(baseUrl);
  }
}

export function forgetListRetries(): void {
  lastRetry.clear();
}
