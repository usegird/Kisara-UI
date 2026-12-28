import { LOCALE_KEY, resolveLocale } from '@/i18n/locales';
import { safeStorage } from '@/lib/safe-storage';
import { followColorScheme } from '@/welcome/color-scheme';
import { guidePathOf, moveTo } from '@/welcome/paths';

followColorScheme();
moveToChosenLanguage();
revealCurrentPage();
openShownImage();

function moveToChosenLanguage(): void {
  if (document.querySelector('[data-guide-languages]') === null) return;
  const saved = safeStorage().getItem(LOCALE_KEY);
  moveTo(guidePathOf(resolveLocale(saved, globalThis.navigator?.languages ?? [])), 'replace');
}

function revealCurrentPage(): void {
  const nav = document.querySelector<HTMLElement>('[data-guide-nav]');
  const current = nav?.querySelector<HTMLElement>('[aria-current="page"]');
  if (!nav || !current) return;
  const offset = current.getBoundingClientRect().top - nav.getBoundingClientRect().top;
  nav.scrollTop += offset - nav.clientHeight / 2;
}

function openShownImage(): void {
  for (const link of document.querySelectorAll<HTMLAnchorElement>('[data-guide-image]')) {
    link.addEventListener('click', () => {
      const shown = link.querySelector('img')?.currentSrc ?? '';
      if (shown.length > 0) link.href = shown;
    });
  }
}
