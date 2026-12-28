import { isRecord, isUnknownArray, parseJsonOrNull } from '@/lib/guards';
import { safeStorage } from '@/lib/safe-storage';
import { readFromExistingDb } from '@/store/persist/app-db';

export const LAYOUT_KEY = 'layout';

export const TAB_LAYOUT_KEY = 'kisaraui.layout';

export const LAYOUT_VERSION = 2;

export async function hasOpenTabs(): Promise<boolean> {
  const own = safeStorage('session').getItem(TAB_LAYOUT_KEY);
  if (typeof own === 'string' && holdsTabs(parseJsonOrNull(own))) return true;
  return holdsTabs(await readFromExistingDb('session', LAYOUT_KEY));
}

function holdsTabs(layout: unknown): boolean {
  return (
    isRecord(layout) &&
    layout.version === LAYOUT_VERSION &&
    isUnknownArray(layout.tabs) &&
    layout.tabs.length > 0
  );
}
