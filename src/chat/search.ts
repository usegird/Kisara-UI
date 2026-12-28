import { chatNameSources } from '@/chat/chat-sources';
import { selectedCandidate } from '@/chat/edit';
import { applyMacros } from '@/chat/macros';
import type { Chat } from '@/chat/types';
import { matchesAllTerms } from '@/lib/search-terms';

export interface SnippetPart {
  readonly text: string;
  readonly hit: boolean;
}

export interface MessageHit {
  readonly messageId: string;
  readonly snippet: readonly SnippetPart[];
}

interface ChatMatches {
  readonly count: number;
  readonly hits: readonly MessageHit[];
}

export const MAX_HITS = 100;
const BEFORE = 20;
const SNIPPET_LENGTH = 120;
const ELLIPSIS = '…';

export function searchMessages(chat: Chat, terms: readonly string[]): ChatMatches {
  const names = chatNameSources(chat.character, chat.persona);
  const hits: MessageHit[] = [];
  let count = 0;
  for (const message of chat.messages) {
    const raw = selectedCandidate(message)?.content ?? '';
    if (raw.length === 0) continue;
    const text = applyMacros(raw, names, 'show');
    if (!matchesAllTerms(text, terms)) continue;
    count += 1;
    if (hits.length < MAX_HITS)
      hits.push({ messageId: message.id, snippet: snippetOf(text, terms) });
  }
  return { count, hits };
}

export function snippetOf(source: string, terms: readonly string[]): readonly SnippetPart[] {
  const text = source.trim().replace(/\s+/gu, ' ');
  const lowered = text.toLowerCase();
  const found = terms.map((term) => lowered.indexOf(term)).filter((at) => at >= 0);
  const from = Math.max(0, Math.min(...found, text.length) - BEFORE);
  const to = Math.min(text.length, from + SNIPPET_LENGTH);
  const parts: SnippetPart[] = [];
  if (from > 0) parts.push({ text: ELLIPSIS, hit: false });
  let at = from;
  while (at < to) {
    const next = nextHit(lowered, terms, at, to);
    if (next === null) break;
    if (next.start > at) parts.push({ text: text.slice(at, next.start), hit: false });
    parts.push({ text: text.slice(next.start, next.end), hit: true });
    at = next.end;
  }
  if (at < to) parts.push({ text: text.slice(at, to), hit: false });
  if (to < text.length) parts.push({ text: ELLIPSIS, hit: false });
  return parts;
}

function nextHit(
  lowered: string,
  terms: readonly string[],
  at: number,
  to: number,
): { readonly start: number; readonly end: number } | null {
  let best: { start: number; end: number } | null = null;
  for (const term of terms) {
    const start = lowered.indexOf(term, at);
    if (start < 0 || start >= to) continue;
    const end = Math.min(to, start + term.length);
    const better = best === null || start < best.start || (start === best.start && end > best.end);
    if (better) best = { start, end };
  }
  return best;
}
