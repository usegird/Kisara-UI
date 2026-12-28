import { create } from 'zustand';

import type { ApiPromptDiagnostic } from '@/graph/to-api-prompt';
import type { NodeId } from '@/graph/types';
import { setOwn } from '@/lib/own-key';
import type { RunRejection } from '@/queue/run-report';

export interface SaveNotice {
  readonly kind: 'restored' | 'parallel';
  readonly tabId: string;
  readonly name: string;
  readonly savedAt: number | null;
  readonly source?: string | undefined;
}

export interface TabReport {
  readonly diagnostics: readonly ApiPromptDiagnostic[];
  readonly rejection: RunRejection | null;
  readonly forbidden: boolean;
  readonly dismissed: ReadonlySet<string>;
}

interface RunReportState {
  readonly reports: Readonly<Record<string, TabReport>>;
  readonly saveNotices: readonly SaveNotice[];

  readonly begin: (tabId: string, diagnostics: readonly ApiPromptDiagnostic[]) => void;
  readonly reject: (tabId: string, rejection: RunRejection) => void;
  readonly forbid: (tabId: string) => void;
  readonly addSaveNotices: (notices: readonly SaveNotice[]) => void;
  readonly dropSaveNotices: (resolved: (notice: SaveNotice) => boolean) => void;
  readonly dropDiagnostics: (tabId: string, nodeIds: readonly NodeId[]) => void;
  readonly dismiss: (tabId: string, key: string) => void;
  readonly reveal: RevealRequest | null;
  readonly requestReveal: (cardId: NodeId) => void;
  readonly clearReveal: () => void;
  readonly folderFixes: readonly FolderFixNotice[];
  readonly addFolderFixes: (notices: readonly FolderFixNotice[]) => void;
}

export interface FolderFixNotice {
  readonly tabId: string;
  readonly promptNodeId: string;
  readonly widgetName: string;
  readonly to: string;
}

interface RevealRequest {
  readonly cardId: NodeId;
  readonly seq: number;
}

export const EMPTY_REPORT: TabReport = {
  diagnostics: [],
  rejection: null,
  forbidden: false,
  dismissed: new Set(),
};

let revealSeq = 0;

export const useRunReportStore = create<RunReportState>()((set) => ({
  reports: {},
  saveNotices: [],

  begin: (tabId, diagnostics) =>
    set((state) => ({
      reports: withReport(state.reports, tabId, { ...EMPTY_REPORT, diagnostics }),
    })),
  reject: (tabId, rejection) =>
    set((state) => ({ reports: withReport(state.reports, tabId, { rejection }) })),
  forbid: (tabId) =>
    set((state) => ({ reports: withReport(state.reports, tabId, { forbidden: true }) })),
  addSaveNotices: (notices) =>
    set((state) => ({ saveNotices: [...withoutReplaced(state.saveNotices, notices), ...notices] })),
  dropSaveNotices: (resolved) =>
    set((state) =>
      state.saveNotices.some(resolved)
        ? { saveNotices: state.saveNotices.filter((notice) => !resolved(notice)) }
        : state,
    ),
  dropDiagnostics: (tabId, nodeIds) => {
    const ids = new Set(nodeIds.map(String));
    set((state) => {
      const diagnostics = state.reports[tabId]?.diagnostics ?? [];
      if (!diagnostics.some((item) => ids.has(item.nodeId))) return state;
      const kept = diagnostics.filter((item) => !ids.has(item.nodeId));
      return { reports: withReport(state.reports, tabId, { diagnostics: kept }) };
    });
  },
  dismiss: (tabId, key) =>
    set((state) => {
      const dismissed = new Set([...(state.reports[tabId]?.dismissed ?? []), key]);
      return { reports: withReport(state.reports, tabId, { dismissed }) };
    }),
  reveal: null,
  requestReveal: (cardId) => set({ reveal: { cardId, seq: (revealSeq += 1) } }),
  clearReveal: () => set({ reveal: null }),
  folderFixes: [],
  addFolderFixes: (notices) =>
    set((state) => ({
      folderFixes: [...withoutSameField(state.folderFixes, notices), ...notices],
    })),
}));

export function selectTabReport(
  state: { readonly reports: Readonly<Record<string, TabReport>> },
  tabId: string,
): TabReport {
  return state.reports[tabId] ?? EMPTY_REPORT;
}

function withReport(
  reports: Readonly<Record<string, TabReport>>,
  tabId: string,
  patch: Partial<TabReport>,
): Readonly<Record<string, TabReport>> {
  const next: Record<string, TabReport> = { ...reports };
  setOwn(next, tabId, { ...(reports[tabId] ?? EMPTY_REPORT), ...patch });
  return next;
}

function withoutSameField(
  kept: readonly FolderFixNotice[],
  notices: readonly FolderFixNotice[],
): FolderFixNotice[] {
  const same = (a: FolderFixNotice, b: FolderFixNotice): boolean =>
    a.tabId === b.tabId && a.promptNodeId === b.promptNodeId && a.widgetName === b.widgetName;
  return kept.filter((old) => !notices.some((notice) => same(old, notice)));
}

function withoutReplaced(
  saveNotices: readonly SaveNotice[],
  notices: readonly SaveNotice[],
): SaveNotice[] {
  return saveNotices.filter(
    (kept) => !notices.some((notice) => notice.tabId === kept.tabId && notice.kind === kept.kind),
  );
}
