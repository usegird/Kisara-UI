import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import {
  AppWindow,
  ArrowDown,
  ArrowUpDown,
  BookOpen,
  Bot,
  Cloud,
  CodeXml,
  Laptop,
  Server,
  Workflow,
  X,
  type LucideIcon,
} from 'lucide-react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Plugin } from 'vite';

import { lookupEntry } from '../src/i18n/catalog-shape.ts';
import { LOCALES, SOURCE_LOCALE } from '../src/i18n/locales.ts';
import { expandCaptures } from '../src/welcome/captures.ts';
import { fillWelcome } from '../src/welcome/fill.ts';
import {
  buildRobots,
  buildSeoHead,
  buildSitemap,
  normalizeSiteUrl,
  type LocalizedPath,
} from '../src/welcome/seo.ts';
import type { Deployment } from './deployment.ts';

const ICONS: Readonly<Record<string, LucideIcon>> = {
  'app-window': AppWindow,
  'arrow-down': ArrowDown,
  'arrow-up-down': ArrowUpDown,
  'book-open': BookOpen,
  bot: Bot,
  cloud: Cloud,
  'code-xml': CodeXml,
  laptop: Laptop,
  server: Server,
  workflow: Workflow,
  x: X,
};

export const SOURCE_HTML_LANG = '<html lang="en">';

const ASSET_MARK = /__VITE_ASSET__([\w$]+)__(?:\$_(.*?)__)?/g;

export function welcomePages(
  root: string,
  deployment: Deployment | null,
  documents: readonly (readonly LocalizedPath[])[],
): Plugin[] {
  const entry = resolve(root, 'index.html');
  let unfilled: string | null = null;
  const captures: Plugin = {
    name: 'kisara:welcome-captures',
    transformIndexHtml: {
      order: 'pre',
      handler: (html, context) =>
        resolve(context.filename) === entry ? expandCaptures(html) : html,
    },
  };
  const pages: Plugin = {
    name: 'kisara:welcome-pages',
    transformIndexHtml: {
      order: 'post',
      handler(html, context) {
        if (resolve(context.filename) !== entry) return html;
        if (context.server === undefined) unfilled = html;
        const code = codeOfPath(context.originalUrl ?? context.path);
        return fillPage(root, html, code, deployment);
      },
    },
    generateBundle: {
      order: 'post',
      handler() {
        if (unfilled === null) return;
        const html = withAssetNames(unfilled, (id) => this.getFileName(id));
        for (const { code } of LOCALES) {
          if (code === SOURCE_LOCALE) continue;
          const source = fillPage(root, html, code, deployment);
          this.emitFile({ type: 'asset', fileName: `${code}/index.html`, source });
        }
        const site = siteUrlOf(deployment);
        this.emitFile({ type: 'asset', fileName: 'robots.txt', source: buildRobots(site) });
        if (site !== null) {
          const source = buildSitemap(site, documents);
          this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source });
        }
      },
    },
  };
  return [captures, pages];
}

export function withAssetNames(html: string, nameOf: (id: string) => string): string {
  return html.replace(
    ASSET_MARK,
    (_whole, id: string, suffix?: string) => `/${nameOf(id)}${suffix ?? ''}`,
  );
}

function codeOfPath(path: string): string {
  const head = path.split('/')[1] ?? '';
  return LOCALES.find((locale) => locale.code === head)?.code ?? SOURCE_LOCALE;
}

export function fillPage(
  root: string,
  html: string,
  code: string,
  deployment: Deployment | null,
): string {
  const own = readCatalog(root, code);
  const source = readCatalog(root, SOURCE_LOCALE);
  const hasTerms = deployment !== null && deployment.settings.terms !== null;
  const replaced = (locale: string, key: string): string | undefined =>
    deployment?.texts.get(locale)?.messages[key];
  const filled = fillWelcome(html, {
    locale: code,
    message: (key) =>
      replaced(code, key) ??
      textOf(lookupEntry(own, key)) ??
      replaced(SOURCE_LOCALE, key) ??
      textOf(lookupEntry(source, key)),
    legal: hasTerms ? (document) => legalOf(deployment, code, document) : null,
    sourceUrl: deployment?.settings.sourceUrl ?? null,
    icon: (name, className) => {
      const icon = ICONS[name];
      if (icon === undefined) throw new Error(`はじめの画面: 知らないアイコン: ${name}`);
      return renderToStaticMarkup(createElement(icon, { className, 'aria-hidden': true }));
    },
  });
  return filled
    .replace(SOURCE_HTML_LANG, `<html lang="${code}">`)
    .replace('</head>', `${buildSeoHead(siteUrlOf(deployment), code)}</head>`);
}

export function messageOf(root: string, code: string, key: string): string {
  const own = lookupEntry(readCatalog(root, code), key);
  const text = textOf(own ?? lookupEntry(readCatalog(root, SOURCE_LOCALE), key));
  if (text === undefined) throw new Error(`unknown message key: ${key}`);
  return text;
}

function readCatalog(root: string, code: string): unknown {
  return JSON.parse(readFileSync(join(root, 'src/i18n/locales', `${code}.json`), 'utf8'));
}

function siteUrlOf(deployment: Deployment | null): string | null {
  return normalizeSiteUrl(deployment?.settings.appOrigin);
}

function legalOf(deployment: Deployment, code: string, document: string): string {
  return deployment.texts.get(code)?.legal[document] ?? '';
}

function textOf(entry: ReturnType<typeof lookupEntry>): string | undefined {
  if (entry === undefined) return undefined;
  return typeof entry === 'string' ? entry : entry.other;
}
