import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { headingIdsOf, renderMarkdown } from '../scripts/guide-markdown';
import { listGuidePaths, renderGuide } from '../scripts/guide-pages';
import { imageSizeOf } from '../scripts/image-size';

const ROOT = process.cwd();
const TEMPLATE = readFileSync(join(ROOT, 'guide/index.html'), 'utf8');
const { pages, images } = renderGuide(ROOT, TEMPLATE, 'https://example.com');

const sources = {
  page: (file: string) => `/${file}/`,
  image: (path: string) => ({ src: path, dark: null, width: 1, height: 1 }),
};

const render = (source: string): string => renderMarkdown(source, sources).html;

function pageAt(fileName: string): string {
  const found = pages.find((page) => page.fileName === fileName);
  if (found === undefined) throw new Error(`頁が無い: ${fileName}`);
  return found.html;
}

function alternatesOf(html: string): Map<string, string> {
  const links = html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)" \/>/g);
  return new Map([...links].map(([, code = '', url = '']) => [code, url]));
}

function renderUntranslated(): { html: string; paths: ReturnType<typeof listGuidePaths> } {
  const root = mkdtempSync(join(tmpdir(), 'kisara-guide-'));
  try {
    cpSync(join(ROOT, 'src/i18n/locales'), join(root, 'src/i18n/locales'), { recursive: true });
    for (const code of ['en', 'ja']) {
      mkdirSync(join(root, 'guide', code), { recursive: true });
      writeFileSync(join(root, 'guide', code, 'README.md'), '# A\n\n## B\n\n- [C](1-1-c.md)\n');
    }
    writeFileSync(join(root, 'guide/ja/1-1-c.md'), '# 題\n\n本文\n');
    const own = renderGuide(root, TEMPLATE, 'https://example.com').pages;
    const html = own.find((page) => page.fileName === 'guide/en/1-1-c/index.html')?.html ?? '';
    return { html, paths: listGuidePaths(root) };
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

describe('文書の書き出し', () => {
  it('日本語のすべてのページが、両方の言語のアドレスと目次に載る', () => {
    const names = readdirSync(join(ROOT, 'guide/ja'))
      .filter((name) => /^\d.*\.md$/.test(name))
      .map((name) => name.slice(0, -'.md'.length));
    for (const code of ['en', 'ja']) {
      const contents = pageAt(`guide/${code}/index.html`);
      for (const name of names) {
        expect(contents).toContain(`href="/guide/${code}/${name}/"`);
        expect(pageAt(`guide/${code}/${name}/index.html`)).toContain(`<html lang="${code}">`);
      }
    }
  });

  it.each(['ja', 'en'])('目次の題は、ページの題と同じ（%s）', (code) => {
    const contents = readFileSync(join(ROOT, `guide/${code}/README.md`), 'utf8');
    for (const [, title, file] of contents.matchAll(/^- \[(.+)\]\((.+)\)$/gm)) {
      const page = readFileSync(join(ROOT, `guide/${code}`, file ?? ''), 'utf8');
      expect(page.split('\n')[0]?.trim()).toBe(`# ${title ?? ''}`);
    }
  });

  it('題の上に、章の名前とページの題を出す。目次の頁には出さない', () => {
    expect(pageAt('guide/ja/1-6-first-image/index.html')).toContain(
      '<p class="guide-place">1. はじめに › 最初の画像を生成する</p><article',
    );
    expect(pageAt('guide/ja/index.html')).not.toContain('guide-place');
  });

  it('訳の無いページは日本語の本文と断りを出し、検索に出さない', () => {
    const { html: missing, paths } = renderUntranslated();
    expect(missing).toContain('<article lang="ja">');
    expect(missing).toContain('not available in English yet');
    expect(missing).toContain('content="noindex"');
    expect(missing).not.toMatch(/rel="(?:canonical|alternate)"/);
    expect(paths.at(-1)).toEqual([{ code: 'ja', path: '/guide/ja/1-1-c/' }]);
  });

  it('検索に出す一覧は、書き出す頁と過不足なく一致する', () => {
    const listed = listGuidePaths(ROOT).flatMap((paths) => paths.map(({ path }) => path));
    const written = pages
      .filter(({ html }) => !html.includes('content="noindex"'))
      .map(({ fileName }) => `/${fileName.replace(/index\.html$/, '')}`);
    expect([...listed].sort()).toEqual([...written].sort());
  });

  it('自分を正とし、同じページの英語と日本語が互いを指し、既定は英語にする', () => {
    for (const page of ['', '1-5-connect-comfyui/']) {
      const url = (code: string): string => `https://example.com/guide/${code}/${page}`;
      for (const code of ['en', 'ja']) {
        const html = pageAt(`guide/${code}/${page}index.html`);
        expect(html).toContain(`<link rel="canonical" href="${url(code)}" />`);
        expect(Object.fromEntries(alternatesOf(html))).toEqual({
          en: url('en'),
          ja: url('ja'),
          'x-default': url('en'),
        });
      }
    }
  });

  it('説明は題の次の段落にする。数字で始まる段落も飛ばさない', () => {
    const source = readFileSync(join(ROOT, 'guide/ja/4-4-upscale-tour.md'), 'utf8');
    const lead = source.split(/\r?\n\s*\n/)[1] ?? '';
    expect(lead).toMatch(/^\d/);
    expect(pageAt('guide/ja/4-4-upscale-tour/index.html')).toContain(
      `<meta name="description" content="${lead.slice(0, 10)}`,
    );
  });

  it('公開先の URL が無ければ、検索の印を出さない', () => {
    const [first] = renderGuide(ROOT, TEMPLATE, undefined).pages;
    expect(first?.html).not.toMatch(/rel="(?:canonical|alternate)"/);
  });

  it('訳のあるページはその言語の本文を出し、検索に出す', () => {
    const translated = pageAt('guide/en/1-5-connect-comfyui/index.html');
    expect(translated).toContain('<article lang="en">');
    expect(translated).not.toContain('noindex');
    expect(translated).toContain('href="https://example.com/guide/en/1-5-connect-comfyui/"');
  });

  it('画像は頁の言語の物を、ライトとダークの組で出す', () => {
    const japanese = pageAt('guide/ja/1-6-first-image/index.html');
    expect(japanese).toContain('src="/guide/ja/images/1-6-workflow-light.jpg"');
    expect(japanese).toContain('srcSet="/guide/ja/images/1-6-workflow-dark.jpg"');
    expect(pageAt('guide/en/1-6-first-image/index.html')).toContain(
      'src="/guide/en/images/1-6-workflow-light.jpg"',
    );
    expect(images).toContain('ja/images/1-6-workflow-dark.jpg');
  });

  it('埋めていない印・読まれなかった強調・インラインの style を残さない', () => {
    for (const { html } of pages) {
      const text = html.replace(/<(code|pre)\b[\s\S]*?<\/\1>/g, '');
      expect(text).not.toMatch(/__GUIDE_|data-guide-page|\*\*|\sstyle="/);
    }
  });
});

describe('Markdown の変換', () => {
  it('印の直後に文字が続く強調も読み、注意の段落を枠にする', () => {
    expect(render('**重要：**この操作は戻せません。')).toBe(
      '<p class="guide-note guide-important"><strong>重要：</strong>この操作は戻せません。</p>',
    );
    expect(render('`**重要：**この`')).toContain('**重要：**この');
  });

  it('アイコンの形の語の前にアイコンを出し、語は残す', () => {
    const html = render('「消す」のアイコン（ごみ箱）と（メモなど）');
    expect(html).toMatch(/アイコン<svg[^>]*guide-icon[\s\S]*<\/svg>（ごみ箱）と（メモなど）/);
    expect(html.match(/<svg/g)).toHaveLength(1);
  });

  it('表の中では、形の括弧をアイコンに替え、語を読み上げの名前に残す', () => {
    const table = (cell: string): string => render(`| a |\n| --- |\n| ${cell} |\n`);
    const html = table('「編集」（鉛筆）と（メモなど）');
    expect(html).toMatch(
      /<td>「編集」<svg[^>]*aria-label="鉛筆"[\s\S]*<\/svg>と（メモなど）<\/td>/,
    );
    expect(html).not.toContain('（鉛筆）');
    expect(table('"Edit" (pencil) and (a note)')).toMatch(/<\/svg> and \(a note\)<\/td>/);
  });

  it('英語の形の語にも、同じアイコンを出す', () => {
    const html = render('the "Delete" icon (trash can), "List" (such as "A"; clock), and (a note)');
    expect(html).toMatch(/icon<svg[^>]*lucide-trash-2[\s\S]*?<\/svg> \(trash can\)/);
    expect(html).toMatch(/lucide-rotate-ccw-clock[\s\S]*?<\/svg>; clock\), and \(a note\)/);
    expect(html.match(/<svg/g)).toHaveLength(2);
    expect(render('"Upload images" (up arrow)')).toContain('lucide-upload');
  });

  it('英語のページには、日本語のページと同じ数のアイコンが出る', () => {
    const count = (code: string, name: string): number =>
      pageAt(`guide/${code}/${name}/index.html`).match(/<svg[^>]*guide-icon/g)?.length ?? 0;
    const names = readdirSync(join(ROOT, 'guide/en')).filter((name) => /^\d.*\.md$/.test(name));
    for (const name of names.map((file) => file.slice(0, -'.md'.length))) {
      expect(`${name}: ${String(count('en', name))}`).toBe(`${name}: ${String(count('ja', name))}`);
    }
  });

  it('ほかのページへのリンクを頁のアドレスにし、外のリンクは新しいタブで開く', () => {
    expect(render('[料金](1-2-a.md#料金)')).toContain('href="/1-2-a.md/#料金"');
    expect(render('[外](https://example.com)')).toContain('target="_blank"');
  });

  it('見出しの id は重ならず、リンクを確かめる側と同じになる', () => {
    const source = '## `a` の例: 1\n\n## 同じ\n\n### 同じ\n\n```\n# 注釈\n```\n';
    const ids = [...render(source).matchAll(/<h\d id="([^"]+)"/g)].map((match) => match[1]);
    expect(ids).toEqual(['a-の例-1', '同じ', '同じ-1']);
    expect([...headingIdsOf(source)]).toEqual(ids);
  });
});

it('PNG と JPEG の大きさを読む', () => {
  const read = (name: string) => imageSizeOf(readFileSync(join(ROOT, 'guide/en/images', name)));
  expect(read('1-1-system-light.png').width).toBeGreaterThan(0);
  const { width, height } = read('1-6-workflow-light.jpg');
  expect(width / height).toBeCloseTo(1.6, 1);
});
