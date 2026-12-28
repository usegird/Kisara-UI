import type { NodeDefinitionMap } from '@/graph/types';
import type { EditDraft } from '@/graph/workflow-edit/edit-types';
import {
  definitionPart,
  detailedCountOf,
  foundDefinitions,
  searchPart,
  type DefinitionLookup,
} from '@/graph/workflow-edit/lookup-definition';
import type { LookupRequest } from '@/graph/workflow-edit/lookup-parse';
import { workflowPart } from '@/graph/workflow-edit/lookup-workflow';
import type { ResultPart } from '@/graph/workflow-edit/result-pack';
import type { LookupScope } from '@/graph/workflow-edit/scopes';
import { isRecord } from '@/lib/guards';

export interface OtherTab {
  readonly id: string;
  readonly name: string;
  readonly draft: EditDraft;
  readonly definitions: NodeDefinitionMap;
}

export interface LookupContext extends DefinitionLookup {
  readonly draft: EditDraft;
  readonly otherTabs: readonly OtherTab[];
  readonly connected: boolean;
}

export interface LookupAnswer {
  readonly part: ResultPart;
  readonly denied: LookupScope | null;
}

export function answerLookup(context: LookupContext, request: LookupRequest): LookupAnswer {
  if (request.kind === 'unreadable') return refused({ error: 'unreadable_request' });
  const scope = scopeOf(request);
  if (!context.scopes[scope]) {
    const head = { kind: request.kind, error: 'not_permitted', scope };
    return { ...refused(head), denied: scope };
  }
  if (request.kind === 'tabs') return { part: tabsPart(context.otherTabs), denied: null };
  if (request.kind === 'workflow') {
    return request.tab.length > 0
      ? otherTabAnswer(context, request.tab, request.nodes)
      : flowAnswer(context, request.nodes);
  }
  if (!context.connected) return refused({ kind: request.kind, error: 'not_connected_to_comfyui' });
  const part =
    request.kind === 'search'
      ? searchPart(context, request)
      : definitionPart(context, request.classType, request.optionsQuery);
  return { part, denied: null };
}

function scopeOf(request: Exclude<LookupRequest, { readonly kind: 'unreadable' }>): LookupScope {
  if (request.kind === 'tabs') return 'otherTabs';
  if (request.kind === 'workflow') return request.tab.length > 0 ? 'otherTabs' : 'flow';
  return 'definitions';
}

function flowAnswer(context: LookupContext, nodes: readonly string[]): LookupAnswer {
  const { draft, definitions, scopes } = context;
  const part = workflowPart({ draft, definitions, showsText: scopes.values }, nodes);
  const wanted =
    nodes.length > 0 && part.items.some((item) => isRecord(item) && 'hiddenTexts' in item);
  return { part, denied: wanted ? 'values' : null };
}

function otherTabAnswer(
  context: LookupContext,
  tabId: string,
  nodes: readonly string[],
): LookupAnswer {
  const tab = context.otherTabs.find((candidate) => candidate.id === tabId);
  if (tab === undefined) return refused({ kind: 'workflow', error: 'unknown_tab' });
  const part = workflowPart({ ...tab, showsText: false }, nodes);
  return { part: { ...part, head: { ...part.head, tab: tab.id, name: tab.name } }, denied: null };
}

function tabsPart(tabs: readonly OtherTab[]): ResultPart {
  const items = tabs.map(({ id, name, draft }) => ({
    tab: id,
    name,
    count: draft.workflow.nodes.length,
  }));
  return { head: { kind: 'tabs', found: tabs.length }, listKey: 'tabs', items };
}

export function classesForLookup(
  definitions: NodeDefinitionMap,
  requests: readonly LookupRequest[],
): string[] {
  const detailed = detailedCountOf(searchCountOf(requests));
  const names = requests.flatMap((request): readonly string[] => {
    if (request.kind === 'definition') return [request.classType];
    if (request.kind !== 'search' || !request.withDefinitions) return [];
    return foundDefinitions(definitions, request, detailed).map((found) => found.name);
  });
  return [...new Set(names)];
}

export function searchCountOf(requests: readonly LookupRequest[]): number {
  return requests.filter(({ kind }) => kind === 'search').length;
}

function refused(head: Readonly<Record<string, unknown>>): LookupAnswer {
  return { part: { head, listKey: 'nodes', items: [] }, denied: null };
}
