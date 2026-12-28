import { createElement, type ReactElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

import { GUIDE_ICONS, UPLOAD_ICON, UPLOAD_LABELS } from './guide-icons.ts';

interface TreeNode {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: TreeNode[] | undefined;
}

export interface GuideImage {
  readonly src: string;
  readonly dark: string | null;
  readonly width: number;
  readonly height: number;
}

export interface GuideHeading {
  readonly id: string;
  readonly text: string;
}

interface MarkdownSources {
  readonly page: (file: string) => string;
  readonly image: (path: string) => GuideImage;
}

const LEFT_STRONG = /\*\*([^*]+)\*\*/;

const NOTE_HEAD = /^(重要|注|ヒント|Important|Note|Tip)[：:]$/;

const IMPORTANT_HEAD = /^(重要|Important)/;

const SHAPE_WORDS = Object.keys(GUIDE_ICONS).map(escapeRegExp).join('|');
const SHAPE = new RegExp(`(?=(?:[（。]| \\(|; )(${SHAPE_WORDS})[）)])`);

const EXTERNAL = /^https?:/;

export function renderMarkdown(
  source: string,
  sources: MarkdownSources,
): { html: string; headings: readonly GuideHeading[] } {
  const headings: GuideHeading[] = [];
  const nextId = createSlugger();
  const annotate = () => (tree: TreeNode) => {
    const inTable = new Set<TreeNode>();
    walk(tree, (node) => {
      if (node.type !== 'element') return;
      if (/^h[1-6]$/.test(node.tagName ?? '')) {
        const text = textOf(node);
        const id = nextId(text);
        node.properties = { ...node.properties, id };
        if (node.tagName === 'h2') headings.push({ id, text });
      }
      if (node.tagName === 'p') markNote(node);
      if (node.tagName === 'table') walk(node, (own) => inTable.add(own));
      if (node.tagName === 'code') return;
      node.children = node.children?.flatMap((own) => splitIcons(own, inTable.has(node)));
    });
  };
  const html = renderToStaticMarkup(
    createElement(
      Markdown,
      {
        remarkPlugins: [remarkGfm, () => repairStrong],
        rehypePlugins: [annotate],
        components: {
          a: ({ href = '', children }) => link(href, children, sources),
          img: ({ src, alt = '' }) => picture(sources.image(String(src)), alt),
          i: ({ className, title }) => icon(className ?? '', title),
          table: ({ children }) =>
            createElement(
              'div',
              { className: 'guide-table', tabIndex: 0 },
              createElement('table', null, children),
            ),
        },
      },
      source,
    ),
  );
  return { html, headings };
}

export function headingIdsOf(source: string): ReadonlySet<string> {
  const nextId = createSlugger();
  const body = source.replace(/^\s*```[\s\S]*?^\s*```/gm, '');
  const texts = [...body.matchAll(/^#{1,6} (.+)$/gm)].map((match) => match[1] ?? '');
  return new Set(texts.map((text) => nextId(text.replaceAll('`', '').trim())));
}

function createSlugger(): (text: string) => string {
  const used = new Map<string, number>();
  return (text) => {
    const base = text
      .toLowerCase()
      .replace(/[^\p{L}\p{M}\p{N}\p{Pc}\- ]/gu, '')
      .replaceAll(' ', '-');
    const count = used.get(base) ?? 0;
    used.set(base, count + 1);
    return count === 0 ? base : `${base}-${String(count)}`;
  };
}

function walk(node: TreeNode, visit: (node: TreeNode) => void): void {
  visit(node);
  for (const child of node.children ?? []) walk(child, visit);
}

function textOf(node: TreeNode): string {
  return node.value ?? (node.children ?? []).map(textOf).join('');
}

function repairStrong(tree: TreeNode): void {
  walk(tree, (node) => {
    node.children = node.children?.flatMap((child) => {
      if (child.type !== 'text') return [child];
      return (child.value ?? '').split(LEFT_STRONG).flatMap((part, index): TreeNode[] => {
        if (part.length === 0) return [];
        const text = { type: 'text', value: part };
        return [index % 2 === 0 ? text : { type: 'strong', children: [text] }];
      });
    });
  });
}

function markNote(paragraph: TreeNode): void {
  const [head] = paragraph.children ?? [];
  if (head?.tagName !== 'strong') return;
  const text = textOf(head).trim();
  if (!NOTE_HEAD.test(text)) return;
  const className = IMPORTANT_HEAD.test(text) ? 'guide-note guide-important' : 'guide-note';
  paragraph.properties = { ...paragraph.properties, className };
}

function splitIcons(node: TreeNode, inTable: boolean): TreeNode[] {
  if (node.type !== 'text') return [node];
  const parts = (node.value ?? '').split(SHAPE);
  const result: TreeNode[] = [];
  let before = '';
  parts.forEach((part, index) => {
    if (index % 2 === 0) {
      const shape = parts[index - 1];
      const text = inTable && shape !== undefined ? withoutShape(part, shape) : part;
      if (text.length > 0) result.push({ type: 'text', value: text });
      before = part;
      return;
    }
    const name = UPLOAD_LABELS.find((label) => before.includes(label)) ?? part;
    const bare = inTable && withoutShape(parts[index + 1] ?? '', part) !== parts[index + 1];
    const properties = { className: name, ...(bare ? { title: part } : {}) };
    result.push({ type: 'element', tagName: 'i', properties, children: [] });
  });
  return result;
}

function withoutShape(text: string, shape: string): string {
  const head = [`（${shape}）`, ` (${shape})`].find((own) => text.startsWith(own)) ?? '';
  return text.slice(head.length);
}

function icon(name: string, label: string | undefined): ReactElement {
  const found = UPLOAD_LABELS.includes(name) ? UPLOAD_ICON : GUIDE_ICONS[name];
  if (found === undefined) throw new Error(`guide: unknown icon: ${name}`);
  const reading =
    label === undefined ? { 'aria-hidden': true } : { role: 'img', 'aria-label': label };
  return createElement(found, { className: 'guide-icon', ...reading });
}

function link(href: string, children: ReactNode, sources: MarkdownSources): ReactElement {
  if (EXTERNAL.test(href)) {
    return createElement('a', { href, target: '_blank', rel: 'noopener noreferrer' }, children);
  }
  const [file = '', anchor] = decodeURI(href).split('#');
  const path = file === '' ? '' : sources.page(file);
  return createElement('a', { href: anchor ? `${path}#${anchor}` : path }, children);
}

function picture(image: GuideImage, alt: string): ReactElement {
  const { src, dark, width, height } = image;
  const shown = createElement('img', { src, alt, width, height, loading: 'lazy' });
  const source = { media: '(prefers-color-scheme: dark)', srcSet: dark ?? src };
  return createElement(
    'a',
    { className: 'guide-image', href: src, target: '_blank', 'data-guide-image': '' },
    dark === null ? shown : createElement('picture', null, createElement('source', source), shown),
  );
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
}
