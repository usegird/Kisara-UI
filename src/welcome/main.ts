import { LOCALE_KEY, resolveLocale, SOURCE_LOCALE } from '@/i18n/locales';
import { HAS_TERMS } from '@/lib/deployment';
import { safeStorage } from '@/lib/safe-storage';
import {
  createAcceptance,
  isAccepted,
  isAgreementKey,
  loadAgreement,
  NOTICE_REVISION,
  parseAcceptance,
  PRIVACY_EFFECTIVE_DATE,
  saveAgreement,
  TERMS_EFFECTIVE_DATE,
  TERMS_REVISION,
} from '@/store/persist/agreements';
import { hasOpenTabs } from '@/store/persist/open-tabs';
import { wireCarousel } from '@/welcome/carousel';
import { followColorScheme } from '@/welcome/color-scheme';
import { appPathOf, moveTo, welcomePathOf, type StartKind } from '@/welcome/paths';

interface ConsentState {
  readonly accepted: boolean;
  readonly revised: boolean;
  readonly noticeSeen: boolean;
}

moveToChosenLanguage();
followColorScheme();
fillRuntimeParams();
wireDialogs();
wireCarousel(elementOf('welcome-shots', HTMLElement));
wireConsent();
void showStartButtons();

function moveToChosenLanguage(): void {
  if (document.documentElement.lang !== SOURCE_LOCALE) return;
  const saved = safeStorage().getItem(LOCALE_KEY);
  const code = resolveLocale(saved, globalThis.navigator?.languages ?? []);
  if (code !== SOURCE_LOCALE) moveTo(welcomePathOf(code), 'replace');
}

function fillRuntimeParams(): void {
  const values: Readonly<Record<string, string>> = {
    pageUrl: globalThis.location.origin,
    termsRevision: String(TERMS_REVISION),
    termsDate: TERMS_EFFECTIVE_DATE,
    privacyDate: PRIVACY_EFFECTIVE_DATE,
  };
  for (const element of document.querySelectorAll<HTMLElement>('[data-param]')) {
    element.textContent = values[element.dataset.param ?? ''] ?? '';
  }
}

function wireDialogs(): void {
  for (const opener of document.querySelectorAll<HTMLElement>('[data-open]')) {
    opener.addEventListener('click', () => openDialog(opener.dataset.open ?? ''));
  }
  for (const closer of document.querySelectorAll<HTMLElement>('[data-close]')) {
    closer.addEventListener('click', () => closer.closest('dialog')?.close());
  }
  for (const dialog of document.querySelectorAll('dialog')) {
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) dialog.close();
    });
  }
}

function openDialog(id: string): void {
  const dialog = document.getElementById(id);
  if (dialog instanceof HTMLDialogElement) dialog.showModal();
}

function wireConsent(): void {
  const notice = elementOf('notice-check', HTMLInputElement);
  const consent = HAS_TERMS ? elementOf('consent-check', HTMLInputElement) : null;
  const starts = [...document.querySelectorAll<HTMLButtonElement>('[data-start]')];
  const confirm = elementOf('notice-confirm', HTMLButtonElement);
  const render = (): void => {
    renderConsent(readConsent(), { notice, consent, starts, confirm });
  };
  notice.addEventListener('click', (event) => {
    event.preventDefault();
    openDialog('usage-notice-view');
  });
  confirm.addEventListener('click', () => {
    saveAgreement('notice', createAcceptance(NOTICE_REVISION));
    confirm.closest('dialog')?.close();
    render();
  });
  consent?.addEventListener('change', render);
  for (const start of starts) {
    start.addEventListener('click', () => {
      if (!readConsent().accepted) saveAgreement('terms', createAcceptance(TERMS_REVISION));
      moveTo(appPathOf(startKindOf(start)), 'push');
    });
  }
  globalThis.addEventListener('storage', (event) => {
    if (event.key === null || isAgreementKey(event.key)) render();
  });
  globalThis.addEventListener('pageshow', (event) => {
    if (event.persisted) void showStartButtons();
  });
  render();
}

function startKindOf(button: HTMLButtonElement): StartKind | null {
  const { start } = button.dataset;
  return start === 'chat' || start === 'workflow' ? start : null;
}

async function showStartButtons(): Promise<void> {
  const resumable = await hasOpenTabs();
  for (const start of document.querySelectorAll<HTMLButtonElement>('[data-start]')) {
    start.hidden = (startKindOf(start) === null) !== resumable;
  }
}

function readConsent(): ConsentState {
  const saved = parseAcceptance(loadAgreement('terms'));
  const accepted = !HAS_TERMS || isAccepted(saved);
  return {
    accepted,
    revised: saved !== null && !accepted,
    noticeSeen: isAccepted(parseAcceptance(loadAgreement('notice')), NOTICE_REVISION),
  };
}

function renderConsent(
  state: ConsentState,
  parts: {
    readonly notice: HTMLInputElement;
    readonly consent: HTMLInputElement | null;
    readonly starts: readonly HTMLButtonElement[];
    readonly confirm: HTMLButtonElement;
  },
): void {
  const { notice, consent, starts, confirm } = parts;
  notice.checked = state.noticeSeen;
  notice.disabled = state.noticeSeen;
  confirm.hidden = state.noticeSeen;
  if (consent !== null) {
    if (state.accepted) consent.checked = true;
    consent.disabled = state.accepted;
  }
  const ready = state.noticeSeen && (state.accepted || consent?.checked === true);
  for (const start of starts) start.disabled = !ready;
  for (const element of document.querySelectorAll<HTMLElement>('[data-revised]')) {
    element.hidden = !state.revised;
  }
}

function elementOf<T extends HTMLElement>(id: string, type: new () => T): T {
  const element = document.getElementById(id);
  if (!(element instanceof type)) throw new Error(`welcome page: missing element #${id}`);
  return element;
}
