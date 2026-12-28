import { GUIDE_LOCALES, type StartKind } from './paths.ts';

const MARK = /<template data-capture-list\s*><\/template\s*>/;

const EAGER_COUNT = 4;

interface Capture {
  readonly name: string;
  readonly kind: StartKind;
  readonly caption: string;
}

const CAPTURES: readonly Capture[] = [
  { name: '3-7-group', kind: 'workflow', caption: 'app.welcome.shotWorkflow' },
  { name: '2-2-reply', kind: 'chat', caption: 'app.welcome.shotCharacter' },
  { name: '3-9-viewer', kind: 'workflow', caption: 'app.welcome.shotImages' },
  { name: '2-5-outline', kind: 'chat', caption: 'app.welcome.shotStory' },
  { name: '3-7-subgraph', kind: 'workflow', caption: 'app.welcome.shotSubgraph' },
  { name: '4-2-result', kind: 'chat', caption: 'app.welcome.shotGenerate' },
  { name: '3-10-history-detail', kind: 'workflow', caption: 'app.welcome.shotHistory' },
  { name: '2-7-expression', kind: 'chat', caption: 'app.welcome.shotExpression' },
  { name: '3-5-node-search', kind: 'workflow', caption: 'app.welcome.shotNodeSearch' },
  { name: '2-6-web-search-result', kind: 'chat', caption: 'app.welcome.shotWebSearch' },
  { name: '3-2-repeat', kind: 'workflow', caption: 'app.welcome.shotRepeat' },
  { name: '2-7-dice', kind: 'chat', caption: 'app.welcome.shotDice' },
  { name: '3-8-task-detail', kind: 'workflow', caption: 'app.welcome.shotTaskDetail' },
  { name: '2-5-proposals', kind: 'chat', caption: 'app.welcome.shotProposals' },
  { name: '3-4-insert-lora', kind: 'workflow', caption: 'app.welcome.shotLora' },
  { name: '2-4-lorebook-dialog', kind: 'chat', caption: 'app.welcome.shotDictionary' },
  { name: '3-4-wildcard', kind: 'workflow', caption: 'app.welcome.shotWildcard' },
  { name: '2-7-choices', kind: 'chat', caption: 'app.welcome.shotChoices' },
];

const KIND_LABELS: Readonly<Record<StartKind, string>> = {
  chat: 'app.welcome.startChat',
  workflow: 'app.welcome.startWorkflow',
};

export function expandCaptures(html: string): string {
  return html.replace(MARK, () => CAPTURES.map(captureItem).join(''));
}

function captureItem({ name, kind, caption }: Capture, index: number): string {
  const loading = index < EAGER_COUNT ? 'eager' : 'lazy';
  const pictures = GUIDE_LOCALES.map((code) => {
    const path = `/guide/${code}/images/${name}`;
    return (
      `<picture data-captures="${code}">` +
      `<source media="(prefers-color-scheme: dark)" srcset="${path}-dark.jpg" />` +
      `<img src="${path}-light.jpg" alt="" width="1440" height="900" loading="${loading}"` +
      ' class="welcome-shot" /></picture>'
    );
  });
  const label = `<span class="font-semibold" data-t="${KIND_LABELS[kind]}"></span>`;
  const text = `<span class="text-muted-foreground ml-2" data-t="${caption}"></span>`;
  return (
    `<li class="welcome-shot-item"><figure class="flex flex-col gap-1.5">` +
    `<figcaption class="truncate text-center text-xs">${label}${text}</figcaption>${pictures.join('')}</figure></li>`
  );
}
