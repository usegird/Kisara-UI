import type { LoreEntry, LoreSource } from '@/chat/lore';
import { scannedText } from '@/chat/lore-match';
import type { ChatMessage } from '@/chat/types';
import { normalizeInRange } from '@/lib/clamp';

const SEMANTIC_MARGIN = 0.02;

export const SEMANTIC_LIMIT = { initial: 3, min: 1, max: 30 } as const;

const QUERY_DEPTH = 2;

export type SemanticHits = ReadonlyMap<string, ReadonlySet<number>>;

export const NO_SEMANTIC_HITS: SemanticHits = new Map();

export interface SemanticTarget {
  readonly sourceId: string;
  readonly index: number;
  readonly text: string;
}

export function semanticTargets(sources: readonly LoreSource[]): SemanticTarget[] {
  const seen = new Set<string>();
  return sources.flatMap((source) => {
    if (seen.has(source.id)) return [];
    seen.add(source.id);
    return source.entries.flatMap((entry: LoreEntry, index): SemanticTarget[] =>
      entry.semantic && entry.enabled && !entry.constant && entry.content.trim().length > 0
        ? [{ sourceId: source.id, index, text: entry.content }]
        : [],
    );
  });
}

export interface SemanticQuery {
  readonly latest: string;
  readonly context: string;
}

export function semanticQuery(messages: readonly ChatMessage[], draft = ''): SemanticQuery {
  const texts = [...messages.map(scannedText), draft]
    .filter((content) => content.trim().length > 0)
    .slice(-QUERY_DEPTH);
  return {
    latest: texts.at(-1) ?? '',
    context: texts.length < QUERY_DEPTH ? '' : texts.join('\n'),
  };
}

export function similarity(a: Float32Array, b: Float32Array): number {
  let sum = 0;
  const length = Math.min(a.length, b.length);
  for (let i = 0; i < length; i += 1) sum += (a[i] ?? 0) * (b[i] ?? 0);
  return sum;
}

export function baselineOf(passage: Float32Array, generic: readonly Float32Array[]): number {
  if (generic.length === 0) return 0;
  return generic.reduce((sum, vector) => sum + similarity(vector, passage), 0) / generic.length;
}

export interface SemanticScore {
  readonly sourceId: string;
  readonly index: number;
  readonly score: number;
}

export function pickSemanticHits(
  scores: readonly SemanticScore[],
  floor: number,
  limit: number,
): SemanticHits {
  const best = Math.max(...scores.map((item) => item.score));
  const picked = scores
    .filter((item) => item.score >= floor && item.score >= best - SEMANTIC_MARGIN)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
  const hits = new Map<string, Set<number>>();
  for (const item of picked) {
    const set = hits.get(item.sourceId) ?? new Set<number>();
    set.add(item.index);
    hits.set(item.sourceId, set);
  }
  return hits;
}

export function normalizeSemanticLimit(value: unknown): number {
  return normalizeInRange(value, SEMANTIC_LIMIT, { round: true });
}
