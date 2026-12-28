import axe from 'axe-core';

const SEVERE: ReadonlySet<string> = new Set(['critical', 'serious']);

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

const SNIPPET_LENGTH = 160;

const HIDING_CSS = '.hidden { display: none } .invisible { visibility: hidden }';

export async function severeViolations(): Promise<string[]> {
  const style = document.createElement('style');
  style.textContent = HIDING_CSS;
  document.head.append(style);
  try {
    const { violations } = await axe.run(document, {
      runOnly: { type: 'tag', values: WCAG_TAGS },
      rules: { 'color-contrast': { enabled: false } },
      resultTypes: ['violations'],
    });
    return violations
      .filter(({ impact }) => typeof impact === 'string' && SEVERE.has(impact))
      .flatMap(({ id, nodes }) =>
        nodes.map(({ html }) => `${id}: ${html.slice(0, SNIPPET_LENGTH)}`),
      );
  } finally {
    style.remove();
  }
}
