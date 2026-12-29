import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import type { Plugin } from 'vite';

import { lookupEntry, splitPlaceholders } from '../src/i18n/catalog-shape.ts';
import { LOCALES, SOURCE_LOCALE } from '../src/i18n/locales.ts';

interface DeploymentTerms {
  readonly revision: number;
  readonly effectiveDate: string;
  readonly privacyEffectiveDate: string;
}

export interface DeploymentSettings {
  readonly appOrigin: string;
  readonly gatewayOrigin: string | null;
  readonly contactUrl: string | null;
  readonly sourceUrl: string | null;
  readonly terms: DeploymentTerms | null;
  readonly noticeRevision: number | null;
}

interface DeploymentTexts {
  readonly legal: Readonly<Record<string, string>>;
  readonly messages: Readonly<Record<string, string>>;
}

export interface Deployment {
  readonly settings: DeploymentSettings;
  readonly texts: ReadonlyMap<string, DeploymentTexts>;
}

const DOCUMENTS = ['terms', 'privacy'] as const;

const TEXTS_MODULE = 'virtual:kisara-deployment-texts';

const HEADERS_FILE = '_headers';

export function readDeployment(root: string, folder: string | undefined): Deployment | null {
  if (folder === undefined || folder.trim().length === 0) return null;
  const settings = parseSettings(readJson(join(folder, 'deployment.json')));
  const source = readCatalog(root, SOURCE_LOCALE);
  const texts = new Map<string, DeploymentTexts>();
  for (const { code } of LOCALES) {
    texts.set(code, {
      legal: settings.terms === null ? {} : readLegal(folder, code),
      messages: readMessages(folder, code, source),
    });
  }
  return { settings, texts };
}

export function deploymentPlugin(deployment: Deployment | null): Plugin {
  const resolved = `\0${TEXTS_MODULE}`;
  return {
    name: 'kisara:deployment',
    resolveId: (id) => (id.startsWith(TEXTS_MODULE) ? `\0${id}` : undefined),
    load(id) {
      if (id === resolved) return loaderSource(deployment);
      if (!id.startsWith(`${resolved}/`)) return undefined;
      const texts = deployment?.texts.get(id.slice(resolved.length + 1));
      return `export default ${JSON.stringify(texts ?? { legal: {}, messages: {} })};`;
    },
    writeBundle(options) {
      const path = join(options.dir ?? '', HEADERS_FILE);
      if (!existsSync(path)) return;
      writeFileSync(path, fillHeaders(readFileSync(path, 'utf8'), deployment?.settings ?? null));
    },
  };
}

export function fillHeaders(text: string, settings: DeploymentSettings | null): string {
  const gateway = settings?.gatewayOrigin ?? null;
  return text
    .replaceAll('__GATEWAY_ORIGIN__', gateway ?? "'self'")
    .replaceAll('__APP_EMBEDDERS__', gateway === null ? "'self'" : "'none'")
    .replaceAll('__APP_ORIGIN__', settings?.appOrigin ?? "'self'");
}

function loaderSource(deployment: Deployment | null): string {
  const codes = [...(deployment?.texts.keys() ?? [])];
  const rows = codes.map(
    (code) => `${JSON.stringify(code)}: () => import(${JSON.stringify(`${TEXTS_MODULE}/${code}`)})`,
  );
  return `export default { ${rows.join(', ')} };`;
}

function parseSettings(raw: unknown): DeploymentSettings {
  const settings = recordOf(raw, 'deployment.json');
  const terms = settings.terms === null ? null : recordOf(settings.terms, 'terms');
  return {
    appOrigin: originOf(settings.appOrigin, 'appOrigin'),
    gatewayOrigin:
      settings.gatewayOrigin === null ? null : originOf(settings.gatewayOrigin, 'gatewayOrigin'),
    contactUrl: settings.contactUrl === null ? null : urlOf(settings.contactUrl, 'contactUrl'),
    sourceUrl: settings.sourceUrl === null ? null : urlOf(settings.sourceUrl, 'sourceUrl'),
    terms:
      terms === null
        ? null
        : {
            revision: revisionOf(terms.revision, 'terms.revision'),
            effectiveDate: textOf(terms.effectiveDate, 'terms.effectiveDate'),
            privacyEffectiveDate: textOf(terms.privacyEffectiveDate, 'terms.privacyEffectiveDate'),
          },
    noticeRevision:
      settings.noticeRevision === null
        ? null
        : revisionOf(settings.noticeRevision, 'noticeRevision'),
  };
}

function readLegal(folder: string, code: string): Record<string, string> {
  return Object.fromEntries(
    DOCUMENTS.map((document) => {
      const name = join('legal', code, `${document}.txt`);
      const text = readFileSync(join(folder, name), 'utf8').replaceAll('\r\n', '\n').trim();
      if (text.length === 0) stop(`${name} が空`);
      return [document, text];
    }),
  );
}

function readMessages(folder: string, code: string, source: unknown): Record<string, string> {
  const name = join('messages', `${code}.json`);
  if (!existsSync(join(folder, name))) return {};
  const messages = recordOf(readJson(join(folder, name)), name);
  return Object.fromEntries(
    Object.entries(messages).map(([key, value]) => {
      const text = textOf(value, `${name} の ${key}`);
      const entry = lookupEntry(source, key);
      if (typeof entry !== 'string') return stop(`${name} の ${key} は差し替えられない文言`);
      if (placeholdersOf(entry) !== placeholdersOf(text)) {
        return stop(`${name} の ${key} は差し込みの名前が表と違う`);
      }
      return [key, text];
    }),
  );
}

function placeholdersOf(text: string): string {
  return splitPlaceholders(text)
    .filter((_, index) => index % 2 === 1)
    .sort()
    .join(',');
}

function readCatalog(root: string, code: string): unknown {
  return readJson(join(root, 'src/i18n/locales', `${code}.json`));
}

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function recordOf(value: unknown, name: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return stop(`${name} がオブジェクトでない`);
  }
  return value as Record<string, unknown>;
}

function textOf(value: unknown, name: string): string {
  return typeof value === 'string' && value.length > 0 ? value : stop(`${name} が文字列でない`);
}

function revisionOf(value: unknown, name: string): number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0
    ? value
    : stop(`${name} が 1 以上の整数でない`);
}

function urlOf(value: unknown, name: string): string {
  const text = textOf(value, name);
  return URL.canParse(text) && /^https?:$/.test(new URL(text).protocol)
    ? text
    : stop(`${name} が URL でない`);
}

function originOf(value: unknown, name: string): string {
  const text = urlOf(value, name);
  return new URL(text).origin === text ? text : stop(`${name} がオリジンの形でない`);
}

function stop(reason: string): never {
  throw new Error(`配信の設定: ${reason}`);
}
