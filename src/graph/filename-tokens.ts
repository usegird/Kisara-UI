import type { ApiPrompt } from '@/graph/to-api-prompt';
import type { Workflow, WorkflowNode } from '@/graph/types';

const FILENAME_INPUT = 'filename_prefix';

const TOKEN = /%([^%]+)%/gu;

const DATE_PREFIX = 'date:';

const DATE_PART = /yyyy|yy|d+|M+|h+|m+|s+/gu;

const SHORT_YEAR_FROM = 2;

const UNSAFE_FILE_CHARS = new Set(['/', '?', '<', '>', '\\', ':', '*', '|', '"']);

const FIRST_PRINTABLE = 0x20;
const DELETE_CHAR = 0x7f;

const SEARCH_NAME_PROPERTY = 'Node name for S&R';

export function withFilenameTokens(prompt: ApiPrompt, workflow: Workflow, now: Date): ApiPrompt {
  let next: ApiPrompt | null = null;
  for (const [id, node] of Object.entries(prompt)) {
    const raw = node.inputs[FILENAME_INPUT];
    if (typeof raw !== 'string' || !raw.includes('%')) continue;
    const expanded = expandTokens(raw, (name) => tokenValue(name, prompt, workflow, now));
    if (expanded === raw) continue;
    next ??= { ...prompt };
    next[id] = { ...node, inputs: { ...node.inputs, [FILENAME_INPUT]: expanded } };
  }
  return next ?? prompt;
}

export function expandTokens(text: string, valueOf: (name: string) => string | null): string {
  return text.replace(TOKEN, (match, name: string) => valueOf(name) ?? match);
}

export function formatDateTokens(format: string, now: Date): string {
  return format.replace(DATE_PART, (part) => {
    if (part === 'yyyy') return String(now.getFullYear());
    if (part === 'yy') return String(now.getFullYear()).slice(SHORT_YEAR_FROM);
    return String(datePartOf(part[0] ?? '', now)).padStart(part.length, '0');
  });
}

function tokenValue(name: string, prompt: ApiPrompt, workflow: Workflow, now: Date): string | null {
  if (name.startsWith(DATE_PREFIX)) return formatDateTokens(name.slice(DATE_PREFIX.length), now);
  const parts = name.split('.');
  if (parts.length !== 2) return null;
  const [nodeName = '', widgetName = ''] = parts;
  const node = findNamedNode(workflow, nodeName);
  if (node === undefined) return null;
  const value = prompt[String(node.id)]?.inputs[widgetName];
  if (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean') {
    return null;
  }
  return toSafeFileName(String(value));
}

function findNamedNode(workflow: Workflow, name: string): WorkflowNode | undefined {
  const bySearchName = workflow.nodes.find(
    (node) => node.properties?.[SEARCH_NAME_PROPERTY] === name,
  );
  return bySearchName ?? workflow.nodes.find((node) => node.title === name);
}

function toSafeFileName(text: string): string {
  return [...text]
    .map((char) => {
      const code = char.codePointAt(0) ?? 0;
      const control = code < FIRST_PRINTABLE || code === DELETE_CHAR;
      return control || UNSAFE_FILE_CHARS.has(char) ? '_' : char;
    })
    .join('');
}

function datePartOf(letter: string, now: Date): number {
  if (letter === 'd') return now.getDate();
  if (letter === 'M') return now.getMonth() + 1;
  if (letter === 'h') return now.getHours();
  if (letter === 'm') return now.getMinutes();
  return now.getSeconds();
}
