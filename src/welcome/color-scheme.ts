const DARK_QUERY = '(prefers-color-scheme: dark)';

export function followColorScheme(): void {
  const query = globalThis.matchMedia(DARK_QUERY);
  const apply = (): void => {
    document.documentElement.classList.toggle('dark', query.matches);
  };
  apply();
  query.addEventListener('change', apply);
}
