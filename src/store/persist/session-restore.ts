import type { StateStorage } from 'zustand/middleware';

import { isRecord } from '@/lib/guards';
import { safeStorage } from '@/lib/safe-storage';
import { hasWebLocks } from '@/lib/web-locks';
import { chatsOpenElsewhere } from '@/store/persist/chat-locks';
import { EDIT_KEY_PREFIX } from '@/store/persist/edit-marks';
import { LAYOUT_KEY, TAB_LAYOUT_KEY } from '@/store/persist/open-tabs';
import { heldStateLocks, stateKeysOf } from '@/store/persist/session';
import { fromStored, parseLayout, TAB_KEY_PREFIX, tabKey } from '@/store/persist/session-format';
import { defaultSessionStore, loadOrNull, type SessionStore } from '@/store/persist/session-store';
import { newSession } from '@/store/slices/tabs-kit';
import { withStateKeys } from '@/store/upgrade/tab-layout';
import { useRunReportStore, type SaveNotice } from '@/store/use-run-report-store';
import { clientIdReady, clientIdRenewed } from '@/store/use-settings-store';
import { useSidePanelStore } from '@/store/use-side-panel-store';
import {
  useTabsStore,
  whenStatesClaimed,
  type Tab,
  type TabSnapshot,
} from '@/store/use-tabs-store';

function readText(storage: StateStorage, key: string): unknown {
  try {
    const text = storage.getItem(key);
    return typeof text === 'string' && text.length > 0 ? (JSON.parse(text) as unknown) : null;
  } catch {
    return null;
  }
}

interface Written {
  readonly writer: string | null;
  readonly savedAt: number | null;
}

async function loadSnapshots(
  store: SessionStore,
  tabs: readonly Tab[],
): Promise<{ snapshots: Record<string, TabSnapshot>; written: Record<string, Written> }> {
  const snapshots: Record<string, TabSnapshot> = {};
  const written: Record<string, Written> = {};
  await Promise.all(
    tabs.map(async (tab) => {
      if (tab.stateKey === undefined) return;
      const raw = await loadOrNull(store, tabKey(tab.stateKey));
      const snapshot = fromStored(raw);
      if (snapshot === null || !isRecord(raw)) return;
      snapshots[tab.id] = snapshot;
      written[tab.id] = {
        writer: typeof raw.writer === 'string' ? raw.writer : null,
        savedAt: typeof raw.savedAt === 'number' ? raw.savedAt : null,
      };
    }),
  );
  return { snapshots, written };
}

async function noticeOtherWriters(
  tabs: readonly Tab[],
  snapshots: Readonly<Record<string, TabSnapshot>>,
  written: Readonly<Record<string, Written>>,
): Promise<void> {
  const clientId = await clientIdReady;
  if (await clientIdRenewed) return;
  const notices: SaveNotice[] = [];
  for (const tab of tabs) {
    const entry = written[tab.id];
    if (entry === undefined || entry.writer === null || entry.writer === clientId) continue;
    notices.push({
      kind: 'restored',
      tabId: tab.id,
      name: snapshots[tab.id]?.name ?? '',
      savedAt: entry.savedAt,
    });
  }
  if (notices.length > 0) useRunReportStore.getState().addSaveNotices(notices);
}

async function withoutChatsOpenElsewhere(layout: {
  readonly tabs: readonly Tab[];
  readonly activeId: string;
}): Promise<{ tabs: readonly Tab[]; activeId: string }> {
  const ids = layout.tabs.flatMap((tab) => (tab.chatId === undefined ? [] : [tab.chatId]));
  const elsewhere = ids.length === 0 ? new Set<string>() : await chatsOpenElsewhere(ids);
  if (elsewhere.size === 0) return layout;
  const tabs = layout.tabs.filter((tab) => tab.chatId === undefined || !elsewhere.has(tab.chatId));
  const kept = tabs.some((tab) => tab.id === layout.activeId);
  return { tabs, activeId: kept ? layout.activeId : (tabs[0]?.id ?? '') };
}

function renewSessions(tabs: readonly Tab[]): readonly Tab[] {
  return tabs.map((tab) => (tab.kind === 'workflow' ? { ...tab, runSession: newSession() } : tab));
}

interface Orphan {
  readonly stateKey: string;
  readonly snapshot: TabSnapshot;
  readonly savedAt: number;
}

async function adoptOrphans(store: SessionStore): Promise<void> {
  if (!hasWebLocks()) return;
  await whenStatesClaimed();

  const keep = new Set<string>(stateKeysOf(useTabsStore.getState().tabs));
  for (const stateKey of (await heldStateLocks()) ?? []) keep.add(stateKey);
  const keys = await store.keys();
  const orphans: Orphan[] = [];
  for (const key of keys) {
    if (!key.startsWith(TAB_KEY_PREFIX)) continue;
    if (keep.has(key.slice(TAB_KEY_PREFIX.length))) continue;
    const orphan = await readOrphan(store, key);
    if (orphan !== null) orphans.push(orphan);
  }
  orphans.sort((a, b) => a.savedAt - b.savedAt);
  for (const stateKey of await useTabsStore.getState().adopt(orphans)) keep.add(stateKey);
  await removeEmptyEditMarks(store, keys, keep);
}

async function readOrphan(store: SessionStore, key: string): Promise<Orphan | null> {
  const raw = await loadOrNull(store, key);
  const snapshot = fromStored(raw);
  if (snapshot === null || !isRecord(raw) || snapshot.workflow === null) {
    await store.delete(key);
    return null;
  }
  const savedAt = typeof raw.savedAt === 'number' ? raw.savedAt : 0;
  return { stateKey: key.slice(TAB_KEY_PREFIX.length), snapshot, savedAt };
}

async function removeEmptyEditMarks(
  store: SessionStore,
  keys: readonly string[],
  keep: ReadonlySet<string>,
): Promise<void> {
  const stored = new Set(keys.filter((key) => key.startsWith(TAB_KEY_PREFIX)));
  for (const key of keys) {
    if (!key.startsWith(EDIT_KEY_PREFIX)) continue;
    const stateKey = key.slice(EDIT_KEY_PREFIX.length);
    if (!keep.has(stateKey) && !stored.has(tabKey(stateKey))) await store.delete(key);
  }
}

async function adoptQuietly(store: SessionStore): Promise<void> {
  try {
    await adoptOrphans(store);
  } catch {
  }
}

export async function restoreSession(
  store: SessionStore = defaultSessionStore(),
  tabStorage: StateStorage = safeStorage('session'),
): Promise<boolean> {
  const own = parseLayout(withStateKeys(readText(tabStorage, TAB_LAYOUT_KEY)));
  const layout = own ?? parseLayout(withStateKeys(await loadOrNull(store, LAYOUT_KEY)));

  const renew = own === null;
  if (layout !== null) {
    const kept = renew ? await withoutChatsOpenElsewhere(layout) : layout;
    const tabs = renew ? renewSessions(kept.tabs) : kept.tabs;
    const { snapshots, written } = await loadSnapshots(store, tabs);
    useTabsStore.getState().restore(tabs, kept.activeId, snapshots);
    if (!renew) void noticeOtherWriters(tabs, snapshots, written);
    await adoptQuietly(store);
    watchActiveReport();
    return true;
  }

  await adoptQuietly(store);
  watchActiveReport();
  return useTabsStore.getState().tabs.length > 1;
}

function watchActiveReport(): void {
  useSidePanelStore.getState().watchReport(useTabsStore.getState().activeId);
}
