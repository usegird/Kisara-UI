import { create } from 'zustand';

import {
  NO_LOOKUP_SCOPES,
  type LookupScope,
  type LookupScopes,
} from '@/graph/workflow-edit/scopes';

interface ChatPaneState {
  readonly scopes: Readonly<Record<string, LookupScopes>>;
  readonly setScope: (tabId: string, scope: LookupScope, allowed: boolean) => void;
  readonly setScopes: (tabId: string, scopes: LookupScopes) => void;
  readonly editing: Readonly<Record<string, boolean>>;
  readonly setEditing: (tabId: string, editing: boolean) => void;
  readonly systemTemplates: Readonly<Record<string, string>>;
  readonly setSystemTemplate: (tabId: string, templateId: string | null) => void;
  readonly move: (from: string, to: string) => void;
  readonly forget: (tabId: string) => void;
  readonly width: number;
  readonly height: number;
  readonly resize: (size: { readonly width: number } | { readonly height: number }) => void;
}

export const useChatPaneStore = create<ChatPaneState>()((set) => ({
  scopes: {},
  editing: {},
  systemTemplates: {},
  setScope: (tabId, scope, allowed) =>
    set((state) => ({
      scopes: { ...state.scopes, [tabId]: { ...scopesOfTab(state, tabId), [scope]: allowed } },
    })),
  setScopes: (tabId, scopes) => set((state) => ({ scopes: { ...state.scopes, [tabId]: scopes } })),
  setEditing: (tabId, editing) =>
    set((state) => ({ editing: { ...state.editing, [tabId]: editing } })),
  setSystemTemplate: (tabId, templateId) =>
    set((state) => ({ systemTemplates: withTemplate(state.systemTemplates, tabId, templateId) })),

  move: (from, to) =>
    set((state) => ({
      scopes: { ...without(state.scopes, from), [to]: scopesOfTab(state, from) },
      editing: { ...without(state.editing, from), [to]: editsTab(state, from) },
      systemTemplates: withTemplate(
        without(state.systemTemplates, from),
        to,
        state.systemTemplates[from] ?? null,
      ),
    })),
  forget: (tabId) =>
    set((state) => ({
      scopes: without(state.scopes, tabId),
      editing: without(state.editing, tabId),
      systemTemplates: without(state.systemTemplates, tabId),
    })),
  width: 0,
  height: 0,
  resize: (size) => set(size),
}));

export function scopesOfTab(state: Pick<ChatPaneState, 'scopes'>, tabId: string): LookupScopes {
  return state.scopes[tabId] ?? NO_LOOKUP_SCOPES;
}

export function editsTab(state: Pick<ChatPaneState, 'editing'>, tabId: string): boolean {
  return state.editing[tabId] ?? false;
}

function withTemplate(
  templates: Readonly<Record<string, string>>,
  tabId: string,
  templateId: string | null,
): Record<string, string> {
  const rest = without(templates, tabId);
  return templateId === null ? rest : { ...rest, [tabId]: templateId };
}

function without<T>(values: Readonly<Record<string, T>>, tabId: string): Record<string, T> {
  return Object.fromEntries(Object.entries(values).filter(([id]) => id !== tabId));
}
