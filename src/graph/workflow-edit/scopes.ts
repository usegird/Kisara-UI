export const LOOKUP_SCOPES = ['flow', 'values', 'otherTabs', 'definitions', 'models'] as const;

export type LookupScope = (typeof LOOKUP_SCOPES)[number];

export type LookupScopes = Readonly<Record<LookupScope, boolean>>;

export const NO_LOOKUP_SCOPES: LookupScopes = {
  flow: false,
  values: false,
  otherTabs: false,
  definitions: false,
  models: false,
};
