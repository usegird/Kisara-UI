import { SOURCE_LOCALE } from '../i18n/locales.ts';

const APP_PATH = '/app/';

const START_PARAM = 'start';

export type StartKind = 'chat' | 'workflow';

export function appPathOf(kind: StartKind | null): string {
  return kind === null ? APP_PATH : `${APP_PATH}#${START_PARAM}=${kind}`;
}

export function parseStartKind(hash: string): StartKind | null {
  const kind = new URLSearchParams(hash.replace(/^#/, '')).get(START_PARAM);
  return kind === 'chat' || kind === 'workflow' ? kind : null;
}

export const GUIDE_LOCALES: readonly string[] = ['en', 'ja'];

export function guidePathOf(code: string, page?: string): string {
  const locale = GUIDE_LOCALES.includes(code) ? code : SOURCE_LOCALE;
  return page === undefined ? `/guide/${locale}/` : `/guide/${locale}/${page}/`;
}

export function welcomePathOf(code: string): string {
  return code === SOURCE_LOCALE ? '/' : `/${code}/`;
}

export function moveTo(path: string, history: 'push' | 'replace'): void {
  if (history === 'replace') globalThis.location.replace(path);
  else globalThis.location.assign(path);
}
