interface TabScoped {
  readonly capture: (url: string) => unknown;
  readonly restore: (saved: unknown, url: string) => void;
}

const entries = new Map<string, TabScoped>();

export function registerTabScoped(key: string, scoped: TabScoped): void {
  entries.set(key, scoped);
}

interface TabScopedValue<T> {
  readonly current: (url: string) => T | null;
  readonly isValue: (saved: unknown) => saved is T;
  readonly open: (value: T, url: string) => void;
  readonly close: (url: string) => void;
}

export function registerTabScopedValue<T>(key: string, scoped: TabScopedValue<T>): void {
  registerTabScoped(key, {
    capture: (url) => scoped.current(url) ?? undefined,
    restore: (saved, url) => {
      if (scoped.isValue(saved)) scoped.open(saved, url);
      else if (scoped.current(url) !== null) scoped.close(url);
    },
  });
}

export function captureTabScoped(url: string): Readonly<Record<string, unknown>> {
  const saved: Record<string, unknown> = {};
  for (const [key, scoped] of entries) {
    const value = scoped.capture(url);
    if (value !== undefined) saved[key] = value;
  }
  return saved;
}

export function restoreTabScoped(
  saved: Readonly<Record<string, unknown>> | undefined,
  url: string,
): void {
  for (const [key, scoped] of entries) scoped.restore(saved?.[key], url);
}
