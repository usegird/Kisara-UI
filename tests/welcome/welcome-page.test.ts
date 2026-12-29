// @vitest-environment jsdom
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { lookupEntry } from '@/i18n/catalog-shape';
import en from '@/i18n/locales/en.json';
import ja from '@/i18n/locales/ja.json';
import {
  agreementKeyOf,
  loadAgreement,
  NOTICE_REVISION,
  saveAgreement,
  TERMS_REVISION,
} from '@/store/persist/agreements';
import { LAYOUT_VERSION, TAB_LAYOUT_KEY } from '@/store/persist/open-tabs';
import { expandCaptures } from '@/welcome/captures';
import { fillWelcome } from '@/welcome/fill';
import { moveTo, parseStartKind } from '@/welcome/paths';

import { stubMediaQuery } from '../helpers/dom';

vi.mock('@/welcome/paths', async (original) => ({
  ...(await original<typeof import('@/welcome/paths')>()),
  moveTo: vi.fn(),
}));

const ROOT = process.cwd();
const TEMPLATE = expandCaptures(readFileSync(join(ROOT, 'index.html'), 'utf8'));
const AT = '2026-01-01T20:59:59.000Z';
const CONSENT =
  '18 歳以上かつ居住地の成年年齢以上であり、利用規約とプライバシーポリシーに同意します';

async function openPage(code = 'ja'): Promise<void> {
  const html = fillWelcome(TEMPLATE, {
    locale: code,
    message: (key) => {
      const entry = lookupEntry(ja, key) ?? lookupEntry(en, key);
      return typeof entry === 'object' ? entry.other : entry;
    },
    legal: (document) =>
      readFileSync(join(ROOT, 'tests/fixtures/deployment/legal/ja', `${document}.txt`), 'utf8'),
    sourceUrl: 'https://source.example.test/kisara',
    icon: () => '<svg aria-hidden="true"></svg>',
  });
  const inner = /<html[^>]*>([\s\S]*)<\/html>/.exec(html)?.[1] ?? '';
  document.documentElement.lang = code;
  document.documentElement.innerHTML = inner;
  vi.resetModules();
  await import('@/welcome/main');
}

let motion: { cancel: () => void; onfinish: (() => void) | null } | undefined;

function finishMotion(): void {
  motion?.onfinish?.();
}

function byLabel<T extends HTMLElement>(text: string): T {
  const found = [...document.querySelectorAll<HTMLElement>('input')].find(
    (input) =>
      input.getAttribute('aria-label') === text ||
      input.closest('label')?.textContent?.trim() === text,
  );
  if (found === undefined) throw new Error(`無い: ${text}`);
  return found as T;
}

function button(text: string): HTMLButtonElement {
  const found = [...document.querySelectorAll('button')].find(
    (b) => b.textContent?.trim() === text,
  );
  if (found === undefined) throw new Error(`無い: ${text}`);
  return found;
}

function dialog(id: string): HTMLDialogElement {
  return document.getElementById(id) as HTMLDialogElement;
}

beforeEach(() => {
  HTMLElement.prototype.animate = () => {
    motion = { cancel: () => undefined, onfinish: null };
    const noop = (): void => undefined;
    return Object.assign(motion, { pause: noop, play: noop }) as unknown as Animation;
  };
  stubMediaQuery('(prefers-color-scheme: dark)', false);
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.open = false;
  };
});

afterEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  vi.mocked(moveTo).mockClear();
  vi.unstubAllGlobals();
});

describe('はじめの画面の文言', () => {
  it('言語の文言で埋め、文の中の文書の名前を、その文書を開くリンクにする', async () => {
    await openPage();
    expect(document.querySelector('h1')?.textContent).toBe('KisaraUI');
    const terms = button('利用規約');
    expect(terms.parentElement?.textContent).toBe(
      '利用規約とプライバシーポリシーをご確認ください。',
    );
    expect(button('プライバシーポリシー').parentElement).toBe(terms.parentElement);
    expect(document.querySelector('meta[name="description"]')?.getAttribute('content')).toMatch(
      /^KisaraUI は/,
    );
  });

  it('配信元のアドレスは、言語の頁でもドメインまでを出す', async () => {
    window.history.replaceState(null, '', '/ja/?from=test#system');
    await openPage();
    const figure = dialog('welcome-system').querySelector('[data-param="pageUrl"]');
    expect(figure?.textContent).toBe(window.location.origin);
    window.history.replaceState(null, '', '/');
  });

  it('規約の本文の URL を新しいタブで開くリンクにし、版と日付を実行時に埋める', async () => {
    await openPage();
    const policy = dialog('privacy-view');
    const link = policy.querySelector('a[href="https://contact.example.test"]');
    expect(link?.getAttribute('rel')).toBe('noopener noreferrer');
    expect(dialog('terms-view').textContent).toContain(`版 ${String(TERMS_REVISION)}・`);
  });

  it('キャプチャは頁の言語の物だけを残し、その言語の物が無ければ英語の物を出す', async () => {
    const shots = (): [string, string][] =>
      [...document.querySelectorAll('[data-shots] li')].map((item) => [
        item.querySelector('img')?.getAttribute('src') ?? '',
        item.querySelector('figcaption span')?.textContent ?? '',
      ]);
    await openPage('ja');
    const own = shots();
    expect(own.length).toBeGreaterThan(0);
    expect(own.every(([src]) => src.startsWith('/guide/ja/'))).toBe(true);
    expect(own.map(([, kind]) => kind)).toEqual(
      own.map((_, index) => (index % 2 === 0 ? 'Comfy フロー' : 'LLM チャット')),
    );
    await openPage('zh-Hans');
    expect(shots()).toHaveLength(own.length);
    expect(shots().every(([src]) => src.startsWith('/guide/en/'))).toBe(true);
  });

  it('キャプチャのファイルは、撮った言語と配色のすべてにある', () => {
    const paths = [...TEMPLATE.matchAll(/(?:src|srcset)="(\/guide\/[^"]+)"/g)].map(
      (m) => m[1] ?? '',
    );
    expect(paths.length).toBeGreaterThan(0);
    expect(paths.filter((path) => !existsSync(join(ROOT, path)))).toEqual([]);
  });
});

describe('規約とソースコードの URL の無い配信', () => {
  it('同意のチェック・規約の全文・ソースコードのリンクを出さず、注意事項の確認は残す', () => {
    const html = fillWelcome(TEMPLATE, {
      locale: 'ja',
      message: (key) => {
        const entry = lookupEntry(ja, key) ?? lookupEntry(en, key);
        return typeof entry === 'object' ? entry.other : entry;
      },
      legal: null,
      sourceUrl: null,
      icon: () => '',
    });
    const page = new DOMParser().parseFromString(html, 'text/html');
    expect(page.querySelectorAll('#consent-check, #terms-view, #privacy-view')).toHaveLength(0);
    expect(page.querySelector('#notice-check')).not.toBeNull();
    expect(page.querySelectorAll('#welcome-start')).toHaveLength(1);
    expect(page.querySelector('#welcome-start')?.textContent).toBe('始める');
    expect(html).not.toMatch(/__SOURCE_URL__|<\/deploy-if/);
  });
});

describe('画面のキャプチャ', () => {
  it('輪の表側の絵だけを出し、残りは正面へ回って来る前に出す', async () => {
    vi.useFakeTimers();
    await openPage();
    const items = [...document.querySelectorAll<HTMLElement>('[data-shots] li')];
    const hidden = (): number[] => items.flatMap((item, index) => (item.hidden ? [index] : []));
    const last = items.length - 1;
    expect(document.querySelector<HTMLElement>('[data-shots]')?.dataset.flowing).toBe('true');
    expect([hidden()[0], hidden().at(-1)]).toEqual([5, last - 4]);
    vi.advanceTimersByTime(8000);
    expect(hidden()[0]).toBe(7);
    vi.advanceTimersByTime(8000 * items.length);
    expect([hidden(), vi.getTimerCount()]).toEqual([[], 0]);
    vi.useRealTimers();
  });

  it('キーボードの焦点がある間は輪を止め、焦点を移すと回す', async () => {
    const calls: string[] = [];
    HTMLElement.prototype.animate = () =>
      ({
        pause: () => calls.push('pause'),
        play: () => calls.push('play'),
      }) as unknown as Animation;
    await openPage();
    const track = document.querySelector<HTMLElement>('[data-shots]');
    const count = document.querySelectorAll('[data-shots] li').length;
    track?.focus();
    expect(calls).toEqual(Array.from({ length: count }, () => 'pause'));
    track?.blur();
    expect(calls.slice(count)).toEqual(Array.from({ length: count }, () => 'play'));
  });

  it('動きを減らす設定では輪にせず、すべての絵を平らな並びで出す', async () => {
    stubMediaQuery('(prefers-reduced-motion: reduce)', true);
    await openPage();
    expect(document.querySelector<HTMLElement>('[data-shots]')?.dataset.flowing).toBeUndefined();
    expect(document.querySelectorAll('[data-shots] li[hidden]')).toHaveLength(0);
  });

  it('押した絵を大きく出し、出している間は輪を止める。載せただけでは出さない', async () => {
    const calls: string[] = [];
    HTMLElement.prototype.animate = () => {
      motion = { cancel: () => undefined, onfinish: null };
      return Object.assign(motion, {
        pause: () => calls.push('pause'),
        play: () => calls.push('play'),
      }) as unknown as Animation;
    };
    await openPage();
    const zoom = document.querySelector<HTMLElement>('[data-zoom]');
    const images = [...document.querySelectorAll<HTMLImageElement>('[data-shots] img')];
    const shown = (): string | null =>
      zoom?.hidden === false ? (zoom.querySelector('img')?.getAttribute('src') ?? '') : null;
    const srcOf = (index: number): string => images[index]?.getAttribute('src') ?? '';

    const over = new Event('pointerover', { bubbles: true });
    images[0]?.dispatchEvent(Object.assign(over, { pointerType: 'mouse' }));
    expect(shown()).toBeNull();
    images[0]?.click();
    expect([shown(), calls.at(-1)]).toEqual([srcOf(0), 'pause']);
    images[1]?.click();
    expect([shown(), calls.at(-1)]).toEqual([srcOf(1), 'pause']);
    document.body.click();
    expect([shown(), calls.at(-1)]).toEqual([srcOf(1), 'play']);
    finishMotion();
    expect(shown()).toBeNull();
  });

  it.each([
    ['×', (zoom: HTMLElement) => zoom.querySelector<HTMLElement>('[data-zoom-close]')?.click()],
    ['大きな絵', (zoom: HTMLElement) => zoom.querySelector('img')?.click()],
    ['Esc', () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))],
  ])('大きな絵は %s で消し、もう一度押すとまた出す', async (_name, close) => {
    await openPage();
    const zoom = document.querySelector<HTMLElement>('[data-zoom]');
    const image = document.querySelector<HTMLImageElement>('[data-shots] img');
    if (zoom === null || image === null) throw new Error('絵が無い');
    image.click();
    expect(zoom.hidden).toBe(false);
    close(zoom);
    finishMotion();
    expect(zoom.hidden).toBe(true);
    image.click();
    expect(zoom.hidden).toBe(false);
  });
});

describe('同意の枠', () => {
  it('注意事項の確認と同意の印の両方を入れるまで始められず、押すと同意を残して選んだ種別の本体へ移る', async () => {
    await openPage();
    const start = button('LLM チャット');
    const other = button('Comfy フロー');
    expect([start.disabled, other.disabled]).toEqual([true, true]);
    byLabel<HTMLInputElement>(CONSENT).click();
    expect(start.disabled).toBe(true);
    byLabel<HTMLInputElement>('利用上の注意事項を確認しました').click();
    expect(dialog('usage-notice-view').open).toBe(true);
    button('確認した').click();
    expect([start.disabled, other.disabled]).toEqual([false, false]);
    start.click();
    expect(loadAgreement('terms')).toMatchObject({ revision: TERMS_REVISION });
    expect(moveTo).toHaveBeenCalledWith('/app/#start=chat', 'push');
  });

  it('注意事項の印を押しても入らず、閉じるでは残さない。「確認した」で入って外せなくなる', async () => {
    await openPage();
    const box = byLabel<HTMLInputElement>('利用上の注意事項を確認しました');
    box.click();
    expect(box.checked).toBe(false);
    dialog('usage-notice-view').close();
    expect(loadAgreement('notice')).toBeNull();
    button('利用上の注意事項').click();
    button('確認した').click();
    expect([box.checked, box.disabled]).toEqual([true, true]);
    expect(loadAgreement('notice')).toMatchObject({ revision: NOTICE_REVISION });
  });

  it('確認済みなら、注意事項は「確認した」の無い読むだけのポップアップになる', async () => {
    saveAgreement('notice', { revision: NOTICE_REVISION, acceptedAt: AT });
    await openPage();
    expect(button('確認した').hidden).toBe(true);
  });

  it('前の版に同意していたなら改定の要約を出し、今の版に同意済みなら印を入れたまま押せなくする', async () => {
    saveAgreement('terms', { revision: TERMS_REVISION - 1, acceptedAt: AT });
    await openPage();
    const revised = document.querySelector<HTMLElement>('[data-revised]');
    expect(revised?.hidden).toBe(false);
    expect(revised?.textContent).toMatch(/から新しい規約が適用されます/);

    saveAgreement('terms', { revision: TERMS_REVISION, acceptedAt: AT });
    await openPage();
    const consent = byLabel<HTMLInputElement>(CONSENT);
    expect([consent.checked, consent.disabled]).toEqual([true, true]);
  });

  it('同意を書いても、ほかの規約の鍵は消さない', async () => {
    saveAgreement('cloud', { acceptedAt: AT });
    saveAgreement('notice', { revision: NOTICE_REVISION, acceptedAt: AT });
    await openPage();
    byLabel<HTMLInputElement>(CONSENT).click();
    button('Comfy フロー').click();
    expect(moveTo).toHaveBeenCalledWith('/app/#start=workflow', 'push');
    expect(localStorage.getItem(agreementKeyOf('cloud'))).toContain(AT);
  });
});

describe('始めるボタン', () => {
  const shownStarts = (): string[] =>
    [...document.querySelectorAll<HTMLButtonElement>('[data-start]')]
      .filter((start) => !start.hidden)
      .map((start) => start.textContent?.trim() ?? '');
  const keepLayout = (version: number, tabs: readonly unknown[]): void =>
    sessionStorage.setItem(TAB_LAYOUT_KEY, JSON.stringify({ version, tabs, activeId: 'c1' }));
  const TAB = { id: 'c1', kind: 'chat', chatId: 'x' };

  it('開いているタブが残っていれば「再開する」だけを出し、種別を渡さずに本体へ移る', async () => {
    keepLayout(LAYOUT_VERSION, [TAB]);
    await openPage();
    await vi.waitFor(() => expect(shownStarts()).toEqual(['再開する']));
    const resume = button('再開する');
    expect(resume.disabled).toBe(true);
    saveAgreement('notice', { revision: NOTICE_REVISION, acceptedAt: AT });
    byLabel<HTMLInputElement>(CONSENT).click();
    resume.click();
    expect(moveTo).toHaveBeenCalledWith('/app/', 'push');
  });

  it.each([
    ['控えが無い', () => undefined],
    ['並びが空', () => keepLayout(LAYOUT_VERSION, [])],
    ['版が違う', () => keepLayout(LAYOUT_VERSION - 1, [TAB])],
  ])('%sときは、種別を選ぶ 2 つを出す', async (_, prepare) => {
    prepare();
    await openPage();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(shownStarts()).toEqual(['LLM チャット', 'Comfy フロー']);
  });
});

describe('ポップアップと言語', () => {
  it('利用料金の下のリンクから、文書とソースコードを新しいタブで開く', async () => {
    await openPage();
    const links = [...document.querySelectorAll<HTMLAnchorElement>('.welcome-link')];
    expect(links.map((link) => [link.textContent.trim(), link.pathname, link.target])).toEqual([
      ['ドキュメント', '/guide/ja/', '_blank'],
      ['ソースコード', '/kisara', '_blank'],
    ]);
  });

  it('システム構成のリンクから、ローカル端末の枠を持つ経路の図を開き、× で閉じる', async () => {
    await openPage();
    button('システム構成').click();
    const system = dialog('welcome-system');
    expect(system.open).toBe(true);
    expect(system.querySelector('[role="group"]')?.textContent).toContain('ローカル端末');
    system.querySelector<HTMLButtonElement>('[data-close]')?.click();
    expect(system.open).toBe(false);
  });

  it('根の頁は残した言語の頁へ移し、言語の頁を名指しで開いたときは移さない', async () => {
    localStorage.setItem('kisaraui.locale', 'ja');
    await openPage('en');
    expect(moveTo).toHaveBeenCalledWith('/ja/', 'replace');
    vi.mocked(moveTo).mockClear();
    localStorage.setItem('kisaraui.locale', 'en');
    await openPage('ja');
    expect(moveTo).not.toHaveBeenCalled();
  });
});

describe('本体へ渡す種別', () => {
  it('知っている種別だけを読み、ほかは無いものとして扱う', () => {
    expect(parseStartKind('#start=chat')).toBe('chat');
    expect(parseStartKind('#start=workflow')).toBe('workflow');
    expect([parseStartKind(''), parseStartKind('#start=image')]).toEqual([null, null]);
  });
});
