import { LOCALES, SOURCE_LOCALE } from '../i18n/locales.ts';
import { welcomePathOf } from './paths.ts';

export interface LocalizedPath {
  readonly code: string;
  readonly path: string;
}

const WELCOME_PATHS: readonly LocalizedPath[] = LOCALES.map(({ code }) => ({
  code,
  path: welcomePathOf(code),
}));

export function normalizeSiteUrl(raw: string | undefined): string | null {
  const trimmed = (raw ?? '').trim().replace(/\/+$/, '');
  return trimmed.length > 0 ? trimmed : null;
}

export function buildLanguageLinks(
  siteUrl: string | null,
  code: string,
  paths: readonly LocalizedPath[],
): string {
  const own = paths.find((page) => page.code === code);
  if (siteUrl === null || own === undefined) return '';
  const alternates = alternatesOf(paths);
  const link = (language: string, path: string): string =>
    `<link rel="alternate" hreflang="${language}" href="${escapeAttribute(siteUrl + path)}" />`;
  const tags = [
    `<link rel="canonical" href="${escapeAttribute(siteUrl + own.path)}" />`,
    ...alternates.map((page) => link(page.code, page.path)),
  ];
  const source = alternates.find((page) => page.code === SOURCE_LOCALE);
  if (source !== undefined) tags.push(link('x-default', source.path));
  return tags.join('');
}

export function buildSeoHead(siteUrl: string | null, code: string): string {
  if (siteUrl === null) return '';
  const own = LOCALES.find((locale) => locale.code === code);
  const tags = [
    buildLanguageLinks(siteUrl, code, WELCOME_PATHS),
    `<meta property="og:url" content="${escapeAttribute(siteUrl + welcomePathOf(code))}" />`,
  ];
  if (own !== undefined) tags.push(`<meta property="og:locale" content="${own.ogLocale}" />`);
  for (const locale of LOCALES) {
    if (locale.code === code) continue;
    tags.push(`<meta property="og:locale:alternate" content="${locale.ogLocale}" />`);
  }
  return tags.join('');
}

export function buildRobots(siteUrl: string | null): string {
  const lines = ['User-agent: *', 'Allow: /'];
  if (siteUrl !== null) lines.push('', `Sitemap: ${siteUrl}/sitemap.xml`);
  return `${lines.join('\n')}\n`;
}

export function buildSitemap(
  siteUrl: string,
  pages: readonly (readonly LocalizedPath[])[],
): string {
  const entries = [WELCOME_PATHS, ...pages].flatMap((paths) => {
    const alternates = alternatesOf(paths).map(
      ({ code, path }) =>
        `    <xhtml:link rel="alternate" hreflang="${code}" href="${escapeXml(siteUrl + path)}"/>`,
    );
    return paths.map(({ path }) =>
      ['  <url>', `    <loc>${escapeXml(siteUrl + path)}</loc>`, ...alternates, '  </url>'].join(
        '\n',
      ),
    );
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" ' +
      'xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...entries,
    '</urlset>',
    '',
  ].join('\n');
}

function alternatesOf(paths: readonly LocalizedPath[]): readonly LocalizedPath[] {
  return paths.length > 1 ? paths : [];
}

function escapeAttribute(text: string): string {
  return text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
}

function escapeXml(text: string): string {
  return escapeAttribute(text).replaceAll('>', '&gt;');
}
