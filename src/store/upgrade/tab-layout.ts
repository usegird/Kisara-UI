import { isRecord, isUnknownArray } from '@/lib/guards';

const WORKFLOW_KIND = 'workflow';

export function withStateKeys(raw: unknown): unknown {
  if (!isRecord(raw) || !isUnknownArray(raw.tabs)) return raw;
  return { ...raw, tabs: raw.tabs.map(withStateKey) };
}

function withStateKey(tab: unknown): unknown {
  if (!isRecord(tab) || tab.kind !== WORKFLOW_KIND) return tab;
  if (typeof tab.stateKey === 'string' || typeof tab.runSession !== 'string') return tab;
  return { ...tab, stateKey: tab.runSession };
}
