import { existsSync, readFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';

import type { Plugin } from 'vite';

import { LOCALES, SOURCE_LOCALE } from '../src/i18n/locales.ts';
import { GUIDE_LOCALES, guidePathOf, welcomePathOf } from '../src/welcome/paths.ts';
import { buildLanguageLinks, normalizeSiteUrl, type LocalizedPath } from '../src/welcome/seo.ts';
import { headingIdsOf, renderMarkdown, type GuideHeading } from './guide-markdown.ts';
import { imageSizeOf } from './image-size.ts';
import { messageOf, SOURCE_HTML_LANG, withAssetNames } from './welcome-pages.ts';

const GUIDE_SOURCE = 'ja';

const CONTENTS = 'README';

const TEMPLATE = 'guide/index.html';

const COMMENT = /<!--[\s\S]*?-->\s*/g;

const PAGE_MARK = '<div data-guide-page></div>';

const GUIDE_PATH = /^\/guide\/([\w-]+)(?:\/([\w-]+))?\/?$/;

interface Chapter {
  readonly title: string;
  readonly pages: readonly { readonly name: string; readonly title: string }[];
}

interface GuidePage {
  readonly fileName: string;
  readonly html: string;
}

type UsedImages = Set<string>;

export function guidePages(root: string, siteUrl: string | undefined): Plugin {
  const entry = resolve(root, TEMPLATE);
  let unfilled: string | null = null;
  return {
    name: 'kisara:guide-pages',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const path = (request.url ?? '/').split(/[?#]/u)[0] ?? '/';
        const [, code = '', name = CONTENTS] = GUIDE_PATH.exec(path) ?? [];
        if (!GUIDE_LOCALES.includes(code) || !hasPage(root, name)) {
          next();
          return;
        }
        server
          .transformIndexHtml(`/${TEMPLATE}`, readFileSync(entry, 'utf8'), path)
          .then((html) => {
            response.setHeader('Content-Type', 'text/html; charset=utf-8');
            response.end(html);
          })
          .catch(next);
      });
    },
    transformIndexHtml: {
      order: 'post',
      handler(html, context) {
        if (resolve(context.filename) !== entry) return html;
        if (context.server === undefined) unfilled = html;
        const [, code, name = CONTENTS] = GUIDE_PATH.exec(context.originalUrl ?? '') ?? [];
        if (code === undefined) return fillEntry(root, html);
        return fillGuidePage(root, html, { code, name, siteUrl, used: new Set() });
      },
    },
    generateBundle: {
      order: 'post',
      handler() {
        if (unfilled === null) return;
        const html = withAssetNames(unfilled, (id) => this.getFileName(id));
        const { pages, images } = renderGuide(root, html, siteUrl);
        for (const { fileName, html: source } of pages) {
          this.emitFile({ type: 'asset', fileName, source });
        }
        for (const image of images) {
          const source = readFileSync(join(root, 'guide', image));
          this.emitFile({ type: 'asset', fileName: `guide/${image}`, source });
        }
      },
    },
  };
}

export function renderGuide(
  root: string,
  template: string,
  siteUrl: string | undefined,
): { pages: readonly GuidePage[]; images: UsedImages } {
  const used: UsedImages = new Set();
  const pages = GUIDE_LOCALES.flatMap((code) =>
    pageNamesOf(root, code).map((name) => ({
      fileName: `${addressOf(code, name).slice(1)}index.html`,
      html: fillGuidePage(root, template, { code, name, siteUrl, used }),
    })),
  );
  return { pages, images: used };
}

export function listGuidePaths(root: string): readonly (readonly LocalizedPath[])[] {
  const names = new Set(GUIDE_LOCALES.flatMap((code) => pageNamesOf(root, code)));
  return [...names].map((name) => localizedPathsOf(root, name)).filter(({ length }) => length > 0);
}

function localizedPathsOf(root: string, name: string): readonly LocalizedPath[] {
  return GUIDE_LOCALES.filter(
    (code) => existsSync(pathOf(root, code, name)) && pageNamesOf(root, code).includes(name),
  ).map((code) => ({ code, path: addressOf(code, name) }));
}

function pageNamesOf(root: string, code: string): readonly string[] {
  const names = readContents(root, code).flatMap(({ pages }) => pages.map(({ name }) => name));
  return [CONTENTS, ...names];
}

function fillEntry(root: string, template: string): string {
  const links = GUIDE_LOCALES.map(
    (code) =>
      `<li><a lang="${code}" hreflang="${code}" href="${guidePathOf(code)}">` +
      `${escapeHtml(messageOf(root, code, 'app.welcome.guide'))} (${nativeNameOf(code)})</a></li>`,
  );
  const body = `<main class="guide-main" data-guide-languages><ul>${links.join('')}</ul></main>`;
  return fillTemplate(template, { code: SOURCE_LOCALE, title: 'KisaraUI', description: '', body });
}

function fillGuidePage(
  root: string,
  template: string,
  page: {
    readonly code: string;
    readonly name: string;
    readonly siteUrl: string | undefined;
    readonly used: UsedImages;
  },
): string {
  const { code, name, used } = page;
  const text = (key: string): string => escapeHtml(messageOf(root, code, `app.guidePage.${key}`));
  const translated = existsSync(pathOf(root, code, name));
  const language = translated ? code : GUIDE_SOURCE;
  const source = readFileSync(pathOf(root, language, name), 'utf8');
  const { html, headings } = renderMarkdown(source, {
    page: (file) => addressOf(code, basename(file, '.md')),
    image: (path) => imageOf(root, code, basename(path), used),
  });
  assertLinks(root, language, name, source);
  const title = /^# (.+)$/m.exec(source)?.[1] ?? name;
  const notice = translated ? '' : `<p class="guide-note">${text('untranslated')}</p>`;
  const chapters = readContents(root, code);
  const body =
    `<a class="guide-skip" href="#guide-content">${text('skip')}</a>` +
    header(root, code, name) +
    `<div class="guide-layout"><nav class="guide-side guide-nav" data-guide-nav ` +
    `aria-label="${text('contents')}">${navigation(chapters, code, name)}</nav>` +
    `<main id="guide-content" class="guide-main">${place(chapters, name)}${notice}` +
    `<article lang="${language}">${html}</article>` +
    `${pager(chapters, code, name, text)}</main>${toc(headings, text)}</div>`;
  const filled = fillTemplate(template, {
    code,
    title: name === CONTENTS ? title : `${title} - KisaraUI`,
    description: descriptionOf(source),
    body,
  });
  const marks = translated
    ? buildLanguageLinks(normalizeSiteUrl(page.siteUrl), code, localizedPathsOf(root, name))
    : '<meta name="robots" content="noindex" />';
  return filled.replace('</head>', () => `${marks}</head>`);
}

function fillTemplate(
  template: string,
  page: {
    readonly code: string;
    readonly title: string;
    readonly description: string;
    readonly body: string;
  },
): string {
  return (
    template
      .replace(COMMENT, '')
      .replace(SOURCE_HTML_LANG, `<html lang="${page.code}">`)
      .replace('__GUIDE_TITLE__', () => escapeHtml(page.title))
      .replace('__GUIDE_DESCRIPTION__', () => escapeHtml(page.description))
      .replace(PAGE_MARK, () => page.body)
      .replace('<script type="module"', '<script type="module" blocking="render"')
  );
}

function header(root: string, code: string, name: string): string {
  const languages = GUIDE_LOCALES.map((own) => {
    const current = own === code ? ' aria-current="true"' : '';
    const address = addressOf(own, name);
    const attributes = `lang="${own}" hreflang="${own}" href="${address}"${current}`;
    return `<a ${attributes}>${nativeNameOf(own)}</a>`;
  });
  const label = escapeHtml(messageOf(root, code, 'app.guidePage.language'));
  const guide = escapeHtml(messageOf(root, code, 'app.welcome.guide'));
  return (
    '<header class="guide-header">' +
    `<a class="font-semibold" href="${welcomePathOf(code)}">KisaraUI</a>` +
    `<a href="${guidePathOf(code)}">${guide}</a>` +
    `<nav class="guide-languages" aria-label="${label}">${languages.join('')}</nav></header>`
  );
}

function navigation(chapters: readonly Chapter[], code: string, name: string): string {
  return chapters
    .map(({ title, pages }) => {
      const items = pages.map((page) => {
        const current = page.name === name ? ' aria-current="page"' : '';
        const address = addressOf(code, page.name);
        return `<li><a href="${address}"${current}>${escapeHtml(page.title)}</a></li>`;
      });
      return `<h2>${escapeHtml(title)}</h2><ul>${items.join('')}</ul>`;
    })
    .join('');
}

function place(chapters: readonly Chapter[], name: string): string {
  for (const { title, pages } of chapters) {
    const page = pages.find((own) => own.name === name);
    if (page === undefined) continue;
    return `<p class="guide-place">${escapeHtml(title)} › ${escapeHtml(page.title)}</p>`;
  }
  return '';
}

function toc(headings: readonly GuideHeading[], text: (key: string) => string): string {
  if (headings.length === 0) return '';
  const items = headings.map(
    ({ id, text: own }) => `<li><a href="#${escapeHtml(id)}">${escapeHtml(own)}</a></li>`,
  );
  const label = text('onThisPage');
  return (
    `<nav class="guide-side guide-toc" aria-label="${label}"><h2>${label}</h2>` +
    `<ul>${items.join('')}</ul></nav>`
  );
}

function pager(
  chapters: readonly Chapter[],
  code: string,
  name: string,
  text: (key: string) => string,
): string {
  const pages = chapters.flatMap((chapter) => chapter.pages);
  const index = pages.findIndex((page) => page.name === name);
  const item = (rel: 'prev' | 'next', label: string, position: number): string => {
    const page = pages[position];
    if (page === undefined) return '';
    const address = addressOf(code, page.name);
    return `<a rel="${rel}" href="${address}"><span>${label}</span>${escapeHtml(page.title)}</a>`;
  };
  const previous = index === -1 ? '' : item('prev', text('previous'), index - 1);
  return `<div class="guide-pager">${previous}${item('next', text('next'), index + 1)}</div>`;
}

function readContents(root: string, code: string): readonly Chapter[] {
  const source = readFileSync(pathOf(root, code, CONTENTS), 'utf8');
  return source
    .split(/^## /m)
    .slice(1)
    .map((section) => ({
      title: section.split('\n')[0]?.trim() ?? '',
      pages: [...section.matchAll(/^- \[(.+)\]\((.+)\.md\)$/gm)].map((match) => ({
        name: basename(match[2] ?? ''),
        title: match[1] ?? '',
      })),
    }));
}

function assertLinks(root: string, code: string, name: string, source: string): void {
  for (const [, file = '', anchor] of source.matchAll(/\]\(([^)#:\s]*\.md)?(?:#([^)]+))?\)/g)) {
    const target = file === '' ? name : basename(file, '.md');
    const known = hasPage(root, target);
    const path = existsSync(pathOf(root, code, target)) ? code : GUIDE_SOURCE;
    const ids = known ? headingIdsOf(readFileSync(pathOf(root, path, target), 'utf8')) : null;
    if (ids === null || (anchor !== undefined && !ids.has(anchor))) {
      throw new Error(`guide: broken link in ${code}/${name}.md: ${file}#${anchor ?? ''}`);
    }
  }
}

function imageOf(root: string, code: string, name: string, used: UsedImages) {
  const pick = (file: string): string | null => {
    const own = [code, SOURCE_LOCALE].find((language) =>
      existsSync(join(root, 'guide', language, 'images', file)),
    );
    return own === undefined ? null : `${own}/images/${file}`;
  };
  const light = pick(name);
  if (light === null) throw new Error(`guide: missing image: ${name}`);
  const dark = name.includes('-light.') ? pick(name.replace('-light.', '-dark.')) : null;
  used.add(light);
  if (dark !== null) used.add(dark);
  const size = imageSizeOf(readFileSync(join(root, 'guide', light)));
  return { src: `/guide/${light}`, dark: dark === null ? null : `/guide/${dark}`, ...size };
}

function addressOf(code: string, name: string): string {
  return name === CONTENTS ? guidePathOf(code) : guidePathOf(code, name);
}

function pathOf(root: string, code: string, name: string): string {
  return join(root, 'guide', code, `${name}.md`);
}

function hasPage(root: string, name: string): boolean {
  return existsSync(pathOf(root, GUIDE_SOURCE, name));
}

function nativeNameOf(code: string): string {
  return LOCALES.find((locale) => locale.code === code)?.nativeName ?? code;
}

function descriptionOf(source: string): string {
  const paragraph =
    source.split(/\n\s*\n/).find((block) => /^(?!\d+\. )[^#!|\-*\s]/.test(block)) ?? '';
  return paragraph.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[`*]/g, '');
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}
