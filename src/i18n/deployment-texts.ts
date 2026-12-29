import loaders from 'virtual:kisara-deployment-texts';

import { SOURCE_LOCALE } from '@/i18n/locales';

export type LegalDocument = 'terms' | 'privacy';

type DeploymentTexts = Awaited<ReturnType<(typeof loaders)[string]>>['default'];

const loaded = new Map<string, DeploymentTexts>();

async function load(code: string): Promise<void> {
  const loader = loaders[code];
  if (loaded.has(code) || loader === undefined) return;
  try {
    loaded.set(code, (await loader()).default);
  } catch (error) {
    console.error('[配信の設定の文言の読み込み]', error);
  }
}

export async function initDeploymentTexts(code: string): Promise<void> {
  await Promise.all([...new Set([SOURCE_LOCALE, code])].map(load));
}

export function legalText(document: LegalDocument, code: string): string {
  return loaded.get(code)?.legal[document] ?? loaded.get(SOURCE_LOCALE)?.legal[document] ?? '';
}

export function replacedMessage(key: string, code: string): string | undefined {
  return loaded.get(code)?.messages[key];
}
