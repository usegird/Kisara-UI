import { selectedCandidate } from '@/chat/edit';
import type { LoreEntry } from '@/chat/lore';
import type { ChatMessage } from '@/chat/types';

export type LoreReason =
  | { readonly kind: 'constant' }
  | { readonly kind: 'keys'; readonly keys: readonly string[] }
  | { readonly kind: 'semantic' };

export function scannedText(message: ChatMessage): string {
  const candidate = selectedCandidate(message);
  return candidate === undefined || candidate.end.kind === 'streaming' ? '' : candidate.content;
}

function matchedKeys(
  keys: readonly string[],
  target: string,
  entry: LoreEntry,
  macro: (text: string) => string,
): string[] {
  const haystack = entry.caseSensitive ? target : target.toLowerCase();
  return keys
    .map((raw) => macro(raw).trim())
    .filter(
      (key) => key.length > 0 && haystack.includes(entry.caseSensitive ? key : key.toLowerCase()),
    );
}

export function reasonOf(
  entry: LoreEntry,
  spoken: readonly string[],
  macro: (text: string) => string,
  scan: { readonly near: boolean; readonly scanDepth: number },
): LoreReason | null {
  if (!entry.enabled || entry.content.trim().length === 0) return null;
  if (entry.constant) return { kind: 'constant' };
  const depth = entry.scanDepth ?? scan.scanDepth;
  const target = depth <= 0 ? '' : spoken.slice(-depth).join('\n');
  const keys = matchedKeys(entry.keys, target, entry, macro);
  if (keys.length > 0 && passesCondition(entry, target, macro)) return { kind: 'keys', keys };
  return entry.semantic && scan.near ? { kind: 'semantic' } : null;
}

function passesCondition(
  entry: LoreEntry,
  target: string,
  macro: (text: string) => string,
): boolean {
  if (entry.secondaryKeys.length === 0) return true;
  const hit = (key: string): boolean => matchedKeys([key], target, entry, macro).length > 0;
  switch (entry.logic) {
    case 'or':
      return entry.secondaryKeys.some(hit);
    case 'and':
      return entry.secondaryKeys.every(hit);
    case 'nor':
      return !entry.secondaryKeys.some(hit);
    case 'nand':
      return !entry.secondaryKeys.every(hit);
  }
}
