import { useShallow } from 'zustand/react/shallow';

import { withManagerSource } from '@/graph/manager-models';
import { conversionOf } from '@/graph/node-convert/node-convert';
import { outerFieldOf } from '@/graph/subgraph-values';
import { unknownNodeNotice } from '@/graph/to-api-prompt';
import { NODE_MODE } from '@/graph/types';
import { useNodeViews } from '@/hooks/flow/use-node-views';
import { useActiveTabRun } from '@/hooks/run/use-active-tab-run';
import { useManagerModels } from '@/hooks/run/use-manager-models';
import { useMissingModels } from '@/hooks/run/use-missing-models';
import { formatDateTime } from '@/i18n/format';
import { forbiddenRunGuide } from '@/queue/connection-guide';
import {
  buildRunReport,
  innerHeadingOf,
  lastRunFailureOf,
  withoutDismissed,
  type RunReport,
} from '@/queue/run-report';
import { useDefinitionsStore } from '@/store/use-definitions-store';
import { useGraphStore } from '@/store/use-graph-store';
import { useQueueStore } from '@/store/use-queue-store';
import { selectTabReport, useRunReportStore } from '@/store/use-run-report-store';
import { activeSession, useTabsStore } from '@/store/use-tabs-store';

export function useRunReport(): RunReport {
  const activeTab = useTabsStore((state) => state.activeId);
  const { diagnostics, rejection, forbidden, dismissed } = useRunReportStore((state) =>
    selectTabReport(state, activeTab),
  );
  const { error, unknown, ran } = useActiveTabRun((run) => run);
  const session = useTabsStore(activeSession);
  const history = useQueueStore((state) => state.history);
  const restored =
    ran || rejection !== null || forbidden ? null : lastRunFailureOf(history, session);
  const saveNotices = useRunReportStore((state) => state.saveNotices);
  const folderFixes = useRunReportStore((state) => state.folderFixes);
  const tabIds = useTabsStore(useShallow((state) => state.tabs.map((tab) => tab.id)));
  const loaded = useDefinitionsStore((state) => state.definitions.size > 0);
  const views = useNodeViews({ includeHidden: true });

  const missing = loaded
    ? views
        .filter((view) => view.kind === 'unknown' && view.linked)
        .map((view) => ({
          nodeId: view.id,
          classType: view.classType,
          disabled: view.mode === NODE_MODE.mute || view.mode === NODE_MODE.bypass,
          notice: unknownNodeNotice(view.unknownKind, view.classType),
        }))
    : [];

  const models = useMissingModels(loaded);
  const managerModels = useManagerModels(
    rejection !== null ||
      models.missing.some((model) => model.url === null && model.elsewhere === null),
  );
  const workflow = useGraphStore((state) => state.workflow);
  const definitions = useDefinitionsStore((state) => state.definitions);
  const convertible =
    workflow === null || !loaded
      ? []
      : views
          .filter((view) => view.kind !== 'unknown')
          .filter((view) => conversionOf(workflow, view.id, definitions) !== null)
          .map((view) => ({ nodeId: view.id, classType: view.classType }));

  const origin = typeof globalThis.location === 'undefined' ? '' : globalThis.location.origin;
  const report = buildRunReport(
    {
      missing,
      missingModels: models.missing.map((model) => withManagerSource(model, managerModels)),
      managerModels,
      namedModels: models.named,
      diagnostics,
      rejection,
      forbidden: forbidden ? forbiddenRunGuide(origin) : null,
      error: error ?? restored,
      unknown,
      saveNotices: saveNotices
        .filter((notice) => tabIds.includes(notice.tabId))
        .map((notice) => ({
          kind: notice.kind,
          name: notice.name,
          time: notice.savedAt === null ? null : formatDateTime(notice.savedAt),
        })),
      folderFixes: folderFixes.filter((fix) => fix.tabId === activeTab),
      convertible,
    },
    views,
    (promptNodeId) =>
      workflow === null ? null : innerHeadingOf(views, workflow, definitions, promptNodeId),
    (promptNodeId, inputName) =>
      workflow === null ? null : outerFieldOf(workflow, promptNodeId, inputName, definitions),
  );
  return withoutDismissed(report, dismissed);
}
