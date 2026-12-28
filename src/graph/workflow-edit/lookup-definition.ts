import { packOfModule } from '@/graph/node-packs';
import { numberSpec } from '@/graph/number-spec';
import { NO_FILTERS, searchDefinitions, slotSummary } from '@/graph/search';
import type { InputDefinition, NodeDefinition, NodeDefinitionMap } from '@/graph/types';
import { classCandidates } from '@/graph/workflow-edit/edit-nodes';
import { fileKindOf, isFileValue, isUploadInput } from '@/graph/workflow-edit/edit-value';
import type { LookupRequest } from '@/graph/workflow-edit/lookup-parse';
import type { ResultPart } from '@/graph/workflow-edit/result-pack';
import type { LookupScopes } from '@/graph/workflow-edit/scopes';

const MAX_PART_TOKENS = 1500;
const MAX_FOUND = 10;
const DETAILED_FOUND = 3;
const MAX_OPTIONS = 20;
const MAX_CATEGORIES = 5;
const COUNT_LIMIT = 1000;

export interface DefinitionLookup {
  readonly definitions: NodeDefinitionMap;
  readonly scopes: LookupScopes;
  readonly seen: Set<string>;
  readonly detailed: number;
}

type SearchRequest = Extract<LookupRequest, { readonly kind: 'search' }>;

export function foundDefinitions(
  definitions: NodeDefinitionMap,
  request: SearchRequest,
  limit: number,
): NodeDefinition[] {
  const filters = { ...NO_FILTERS, input: request.inputType, output: request.outputType };
  return searchDefinitions(definitions, request.query, { filters, limit });
}

export function detailedCountOf(searches: number): number {
  return Math.max(1, DETAILED_FOUND + 1 - searches);
}

export function searchPart(at: DefinitionLookup, request: SearchRequest): ResultPart {
  const all = foundDefinitions(at.definitions, request, COUNT_LIMIT);
  const shown = all.slice(0, MAX_FOUND);
  const rows = shown.map((definition) => {
    const slots = slotSummary(definition);
    return {
      class: definition.name,
      name: definition.displayName,
      in: slots.inputs,
      out: slots.outputs,
    };
  });
  const isDetailed = (index: number): boolean => request.withDefinitions && index < at.detailed;
  const items = shown.map((definition, index) =>
    isDetailed(index) ? { ...rows[index], ...detailOf(at, definition, '') } : rows[index],
  );
  const shorts = rows.map((row, index) =>
    isDetailed(index) ? { ...row, definition: 'omitted' } : row,
  );
  const over = all.length - shown.length;
  return {
    head: {
      kind: 'search',
      ...(request.query.length > 0 ? { query: request.query } : {}),
      found: all.length,
      ...(over > 0 ? { categories: topCategories(all) } : {}),
    },
    listKey: 'nodes',
    items,
    shorts,
    limit: MAX_PART_TOKENS,
    dropped: over,
  };
}

export function definitionPart(
  at: DefinitionLookup,
  classType: string,
  optionsQuery: string,
): ResultPart {
  const definition = at.definitions.get(classType);
  if (!definition) {
    const names = classCandidates(at.definitions, classType)?.names;
    return {
      head: { kind: 'definition', class: classType, error: 'unknown_class', similar: names },
      listKey: 'inputs',
      items: [],
    };
  }
  const { inputs = [], ...rest } = detailOf(at, definition, optionsQuery);
  return {
    head: { kind: 'definition', class: classType, name: definition.displayName, ...rest },
    listKey: 'inputs',
    items: inputs,
    limit: MAX_PART_TOKENS,
  };
}

interface DefinitionDetail {
  readonly pack?: string;
  readonly inputs?: readonly unknown[];
  readonly outputs?: readonly unknown[];
  readonly sameAsAbove?: true;
}

function detailOf(
  { scopes, seen }: DefinitionLookup,
  definition: NodeDefinition,
  optionsQuery: string,
): DefinitionDetail {
  if (seen.has(definition.name) && optionsQuery.length === 0) return { sameAsAbove: true };
  seen.add(definition.name);
  const pack = packOfModule(definition.module);
  return {
    ...(pack === null ? {} : { pack }),
    outputs: definition.outputs.map((output, slot) => {
      const same = definition.outputs.filter((other) => other.name === output.name).length > 1;
      return { name: same ? `${output.name}#${String(slot)}` : output.name, type: output.type };
    }),
    inputs: definition.inputs.map((input) => inputOf(input, scopes, optionsQuery)),
  };
}

function inputOf(
  input: InputDefinition,
  scopes: LookupScopes,
  optionsQuery: string,
): Record<string, unknown> {
  const spec = numberSpec(input.type, input.config);
  const fallback = input.config.default;
  return {
    name: input.name,
    type: input.type,
    ...(input.required ? {} : { optional: true }),
    ...(input.isWidget ? {} : { link: true }),
    ...(fallback === undefined || isFileValue(fallback) ? {} : { default: fallback }),
    ...(spec?.min == null ? {} : { min: spec.min }),
    ...(spec?.max == null ? {} : { max: spec.max }),
    ...(input.type === 'COMBO' ? optionsOf(input, scopes, optionsQuery) : {}),
    ...(input.autogrow === undefined
      ? {}
      : { repeats: { min: input.autogrow.min, max: input.autogrow.max } }),
    ...(input.branches === undefined
      ? {}
      : {
          inputsByOption: Object.fromEntries(
            input.branches.map((branch) => [
              branch.key,
              branch.inputs.map((inner) => `${inner.name} (${inner.type})`),
            ]),
          ),
        }),
  };
}

function optionsOf(
  input: InputDefinition,
  scopes: LookupScopes,
  query: string,
): Record<string, unknown> {
  const kind = fileKindOf(input.options, isUploadInput(input));
  if (kind === 'other') return { options: 'not_shared: file list' };
  if (kind === 'model' && !scopes.models) return { options: 'not_permitted: models' };
  if (input.options === null) return { options: 'unavailable' };
  const wanted = query.toLowerCase();
  const matched = input.options.filter((option) => String(option).toLowerCase().includes(wanted));
  const shown = matched.slice(0, MAX_OPTIONS);
  return {
    options: shown,
    ...(shown.length < input.options.length ? { optionsTotal: input.options.length } : {}),
  };
}

function topCategories(definitions: readonly NodeDefinition[]): string[] {
  const counts = new Map<string, number>();
  for (const { category } of definitions) counts.set(category, (counts.get(category) ?? 0) + 1);
  return [...counts]
    .sort((a, b) => b[1] - a[1])
    .slice(0, MAX_CATEGORIES)
    .map(([category, count]) => `${category} (${String(count)})`);
}
