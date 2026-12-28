import { expandTokens, formatDateTokens } from '@/graph/filename-tokens';

export const DEFAULT_OUTPUT_SAVE_FORMAT = 'extras/%date:yyyy-MM-dd%_%session%';

const COUNTER_DIGITS = 5;

const DATE_PREFIX = 'date:';

const SESSION_TOKEN = 'session';

const UNSAFE_CHARS = /[\\:*?"<>|]/gu;

const DANGLING_JOINERS = /^[_\-\s.]+|[_\-\s.]+$/gu;

export interface OutputSaveName {
  readonly subfolder: string;
  readonly filename: string;
}

interface KnownFile {
  readonly subfolder: string;
  readonly filename: string;
}

interface SaveNameContext {
  readonly now: Date;
  readonly session: string;
}

export function outputSaveName(
  format: string,
  original: string,
  { now, session }: SaveNameContext,
  known: readonly KnownFile[],
): OutputSaveName {
  const dot = original.lastIndexOf('.');
  const stem = dot > 0 ? original.slice(0, dot) : original;
  const extension = dot > 0 ? original.slice(dot) : '';
  const valueOf = (token: string): string | null => {
    if (token.startsWith(DATE_PREFIX)) {
      return formatDateTokens(token.slice(DATE_PREFIX.length), now);
    }
    return token === SESSION_TOKEN ? session.trim() : null;
  };
  const expanded = expandTokens(format.trim() || DEFAULT_OUTPUT_SAVE_FORMAT, valueOf);
  const parts = expanded
    .replace(UNSAFE_CHARS, '_')
    .split('/')
    .map((part) => part.replace(DANGLING_JOINERS, ''))
    .filter((part) => part.length > 0 && part !== '..');
  const prefix = parts.pop() ?? stem;
  const subfolder = parts.join('/');
  const counter = nextCounter(known, subfolder, prefix);
  return {
    subfolder,
    filename: `${prefix}_${String(counter).padStart(COUNTER_DIGITS, '0')}_${extension}`,
  };
}

function nextCounter(known: readonly KnownFile[], subfolder: string, prefix: string): number {
  let max = 0;
  for (const file of known) {
    if (file.subfolder !== subfolder || !file.filename.startsWith(`${prefix}_`)) continue;
    const rest = file.filename.slice(prefix.length + 1);
    const digits = /^(\d+)_/u.exec(rest)?.[1];
    if (digits !== undefined) max = Math.max(max, Number(digits));
  }
  return max + 1;
}
