import type { StoreApi } from 'zustand';

import { comfyUrlOf, type ChatPlace } from '@/chat/types';
import { newShortId } from '@/lib/id';
import { writeTabList } from '@/lib/tab-id';
import { hold } from '@/lib/web-locks';
import { retainNodeViews } from '@/store/kit/node-views-cache';
import { captureTabScoped, restoreTabScoped } from '@/store/kit/tab-scoped';
import { useAppValuesStore } from '@/store/use-app-values-store';
import { useGraphStore } from '@/store/use-graph-store';
import type { Tab, TabKind, TabSnapshot, TabsState } from '@/store/use-tabs-store';

export const PAST_SESSIONS_KEY = 'kisaraui.session.past';

const PAST_SESSION_LIMIT = 50;

export const STATE_LOCK_PREFIX = 'kisaraui.state:';

const TAB_ID_PREFIX = 'tab-';

export const EMPTY_SNAPSHOT: TabSnapshot = {
  workflow: null,
  name: '',
  savedPath: null,
  dirty: false,
  selectedNodeIds: [],
  hiddenCandidates: new Set(),
  appValues: new Map(),
};

interface TabsStoreAccess {
  readonly set: StoreApi<TabsState>['setState'];
  readonly get: () => TabsState;
}

let counter = 0;

let statesClaimed: Promise<void> = Promise.resolve();

const heldStates = new Set<string>();

export function whenStatesClaimed(): Promise<void> {
  return statesClaimed;
}

export function holdsState(stateKey: string): boolean {
  return heldStates.has(stateKey);
}

export function newSession(): string {
  return newShortId();
}

export function newStateKey(): string {
  const stateKey = newShortId();
  heldStates.add(stateKey);
  void hold(stateLock(stateKey));
  return stateKey;
}

export async function claimState(stateKey: string): Promise<boolean> {
  if (!(await hold(stateLock(stateKey)))) return false;
  heldStates.add(stateKey);
  return true;
}

export function withPast(past: readonly string[], session: string | undefined): readonly string[] {
  if (session === undefined) return past;
  const next = [session, ...past.filter((id) => id !== session)].slice(0, PAST_SESSION_LIMIT);
  writeTabList(PAST_SESSIONS_KEY, next);
  return next;
}

export function nextId(): string {
  counter += 1;
  return `${TAB_ID_PREFIX}${String(counter)}`;
}

export function advanceCounter(tabs: readonly Tab[]): void {
  for (const tab of tabs) {
    const number = Number(tab.id.replace(TAB_ID_PREFIX, ''));
    if (Number.isFinite(number) && number > counter) counter = number;
  }
}

export function startClaimingStates(store: TabsStoreAccess): void {
  statesClaimed = claimStates(store);
}

export function nextActiveId(
  tabs: readonly Tab[],
  closing: string,
  activeId: string,
): string | null {
  if (closing !== activeId) return activeId;

  const index = tabs.findIndex((tab) => tab.id === closing);
  const rest = tabs.filter((tab) => tab.id !== closing);
  if (rest.length === 0) return null;

  return (rest[index] ?? rest[rest.length - 1] ?? rest[0])?.id ?? null;
}

export function lineageOf(tab: Tab): string | undefined {
  return tab.origin ?? tab.stateKey;
}

export function tabPlace(place: ChatPlace): Pick<Tab, 'chatComfyUrl' | 'chatBoth'> {
  return {
    chatComfyUrl: comfyUrlOf(place) ?? undefined,
    chatBoth: place.kind === 'both' || undefined,
  };
}

export function createTabAdder(
  store: TabsStoreAccess,
): (kind: TabKind, snapshot: TabSnapshot, chatId?: string) => string {
  return (kind, snapshot, chatId) => {
    const id = nextId();
    const { activeId, tabs, snapshots } = store.get();
    store.set({
      tabs: [...tabs, newTabOf(id, kind, chatId)],
      activeId: id,
      snapshots: { ...snapshots, [activeId]: currentSnapshot() },
    });
    applySnapshot(snapshot);
    return id;
  };
}

export function currentSnapshot(): TabSnapshot {
  const graph = useGraphStore.getState();
  return {
    workflow: graph.workflow,
    name: graph.name,
    savedPath: graph.savedPath,
    savedOn: graph.savedOn,
    savedOwn: graph.savedOwn,
    dirty: graph.dirty,
    selectedNodeIds: graph.selectedNodeIds,
    hiddenCandidates: graph.hiddenCandidates,
    appValues: useAppValuesStore.getState().values,
    history: graph.history,
    dialogs: captureTabScoped(),
  };
}

export function applySnapshot(snapshot: TabSnapshot): void {
  useGraphStore.getState().restore(snapshot);
  useAppValuesStore.getState().restore(snapshot.appValues);
  restoreTabScoped(snapshot.dialogs);
}

export function forgetClosed(snapshots: Readonly<Record<string, TabSnapshot>>): void {
  retainNodeViews([
    useGraphStore.getState().workflow,
    ...Object.values(snapshots).map((snapshot) => snapshot.workflow),
  ]);
}

function newTabOf(id: string, kind: TabKind, chatId: string | undefined): Tab {
  if (kind === 'workflow') return { id, kind, runSession: newSession(), stateKey: newStateKey() };
  if (kind === 'chat') return { id, kind, chatId };
  return { id, kind };
}

async function claimStates(store: TabsStoreAccess): Promise<void> {
  for (const tab of store.get().tabs) {
    const stateKey = tab.stateKey;
    if (stateKey === undefined || heldStates.has(stateKey)) continue;
    if (await hold(stateLock(stateKey))) {
      heldStates.add(stateKey);
      continue;
    }
    store.set({
      tabs: store.get().tabs.map((item) =>
        item.id === tab.id
          ? {
              ...item,
              stateKey: newStateKey(),
              runSession: newSession(),
              origin: lineageOf(item),
            }
          : item,
      ),
    });
  }
}

function stateLock(stateKey: string): string {
  return `${STATE_LOCK_PREFIX}${stateKey}`;
}
