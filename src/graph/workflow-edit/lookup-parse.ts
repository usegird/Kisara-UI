import { nodeRefText, parseJsonRecord } from '@/graph/workflow-edit/edit-parse';
import { isRecord, isUnknownArray, stringOr } from '@/lib/guards';

export const MAX_LOOKUPS = 10;

export type LookupRequest =
  | { readonly kind: 'workflow'; readonly nodes: readonly string[]; readonly tab: string }
  | { readonly kind: 'tabs' }
  | {
      readonly kind: 'search';
      readonly query: string;
      readonly inputType: string;
      readonly outputType: string;
      readonly withDefinitions: boolean;
    }
  | { readonly kind: 'definition'; readonly classType: string; readonly optionsQuery: string }
  | { readonly kind: 'unreadable' };

export interface ParsedLookup {
  readonly requests: readonly LookupRequest[];
  readonly dropped: number;
}

export function parseLookup(args: string): ParsedLookup | null {
  const raw = parseJsonRecord(args);
  if (raw === null || !isUnknownArray(raw.requests)) return null;
  const requests = raw.requests.slice(0, MAX_LOOKUPS).map(parseRequest);
  return { requests, dropped: Math.max(0, raw.requests.length - MAX_LOOKUPS) };
}

function parseRequest(raw: unknown): LookupRequest {
  if (!isRecord(raw)) return { kind: 'unreadable' };
  switch (raw.kind) {
    case 'workflow':
      return {
        kind: 'workflow',
        nodes: isUnknownArray(raw.nodes)
          ? raw.nodes.map(nodeRefText).filter((ref) => ref !== undefined)
          : [],
        tab: stringOr(raw.tab).trim(),
      };
    case 'tabs':
      return { kind: 'tabs' };
    case 'search': {
      const query = stringOr(raw.query).trim();
      const inputType = stringOr(raw.inputType).trim();
      const outputType = stringOr(raw.outputType).trim();
      if (query.length + inputType.length + outputType.length === 0) return { kind: 'unreadable' };
      const withDefinitions = raw.withDefinitions === true;
      return { kind: 'search', query, inputType, outputType, withDefinitions };
    }
    case 'definition': {
      const classType = stringOr(raw.classType).trim();
      if (classType.length === 0) return { kind: 'unreadable' };
      return { kind: 'definition', classType, optionsQuery: stringOr(raw.optionsQuery).trim() };
    }
    default:
      return { kind: 'unreadable' };
  }
}
