import { activeLocale } from '@/i18n';
import { moveTo, parseStartKind, welcomePathOf, type StartKind } from '@/welcome/paths';

export function welcomeHref(): string {
  return welcomePathOf(activeLocale());
}

export function moveToWelcome(): void {
  moveTo(welcomeHref(), 'replace');
}

export function takeStartKind(): StartKind | null {
  const { hash, pathname, search } = globalThis.location;
  const kind = parseStartKind(hash);
  if (kind !== null) globalThis.history.replaceState(null, '', pathname + search);
  return kind;
}
