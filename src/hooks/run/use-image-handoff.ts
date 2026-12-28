import { promptNodeIdFor } from '@/graph/app-input-values';
import { imageFileValue } from '@/graph/image-options';
import { imageTargetsOf, type ImageTarget, type ImageTargetTab } from '@/graph/image-targets';
import { buildNodeViews } from '@/graph/rows';
import { displayGraph } from '@/graph/subgraph-display';
import type { NodeDefinitionMap, Workflow } from '@/graph/types';
import { useComfyTarget } from '@/hooks/comfy/use-comfy-target';
import { useNodeViews } from '@/hooks/flow/use-node-views';
import { useRunWorkflow } from '@/hooks/run/use-run-workflow';
import { t } from '@/i18n';
import type { OutputFileRef } from '@/port/files';
import { confirmOnServer } from '@/store/kit/image-files-probe';
import { targetKeyOf } from '@/store/use-comfy-targets-store';
import { useConnectionStore } from '@/store/use-connection-store';
import { useDefinitionsStore } from '@/store/use-definitions-store';
import { useGraphStore } from '@/store/use-graph-store';
import { useTabsStore } from '@/store/use-tabs-store';
import { useTaskLogStore } from '@/store/use-task-log-store';

interface ImageHandoff {
  readonly targets: readonly ImageTarget[];
  readonly runWith: (target: ImageTarget, file: OutputFileRef) => Promise<'sent' | 'gone'>;
  readonly busy: boolean;
}

const otherTabCache = new WeakMap<Workflow, WeakMap<NodeDefinitionMap, readonly ImageTarget[]>>();

export function useImageHandoff(): ImageHandoff {
  const baseUrl = useComfyTarget();
  const activeTargets = useActiveTargets();
  const otherTargets = useOtherTabTargets(baseUrl);
  const { runTabWith, busy } = useRunWorkflow();

  const runWith = async (target: ImageTarget, file: OutputFileRef): Promise<'sent' | 'gone'> => {
    if (useConnectionStore.of(baseUrl).getState().status !== 'connected') return 'sent';
    if (!(await confirmOnServer(baseUrl, file))) return 'gone';
    const promptId = await runTabWith(target.tab.id, {
      promptNodeId: promptNodeIdFor(target.view.id, target.row),
      widgetName: target.row.widgetName,
      value: imageFileValue(file),
    });
    if (promptId !== null) useTaskLogStore.of(baseUrl).getState().noteInputImage(promptId, file);
    return 'sent';
  };

  return { targets: [...activeTargets, ...otherTargets], runWith, busy };
}

function useActiveTargets(): readonly ImageTarget[] {
  const views = useNodeViews({ includeHidden: true });
  const activeId = useTabsStore((state) => state.activeId);
  const active = useTabsStore((state) =>
    state.tabs.some((tab) => tab.id === state.activeId && tab.kind === 'workflow'),
  );
  const name = useGraphStore((state) => state.name);
  if (!active) return [];
  return imageTargetsOf(views, { id: activeId, name: tabNameOf(name), appInputOnly: true });
}

function useOtherTabTargets(baseUrl: string): readonly ImageTarget[] {
  const tabs = useTabsStore((state) => state.tabs);
  const activeId = useTabsStore((state) => state.activeId);
  const snapshots = useTabsStore((state) => state.snapshots);
  const definitions = useDefinitionsStore((state) => state.definitions);

  return tabs.flatMap((tab) => {
    const workflow = snapshots[tab.id]?.workflow;
    if (tab.kind !== 'workflow' || tab.id === activeId || !workflow) return [];
    if (targetKeyOf(tab.comfyUrl) !== targetKeyOf(baseUrl)) return [];
    const name = tabNameOf(snapshots[tab.id]?.name ?? '');
    return cachedTargets(workflow, definitions, { id: tab.id, name, appInputOnly: true });
  });
}

function cachedTargets(
  workflow: Workflow,
  definitions: NodeDefinitionMap,
  tab: ImageTargetTab,
): readonly ImageTarget[] {
  let byDefinitions = otherTabCache.get(workflow);
  if (byDefinitions === undefined) {
    byDefinitions = new WeakMap();
    otherTabCache.set(workflow, byDefinitions);
  }
  const known = byDefinitions.get(definitions);
  if (known !== undefined && known.every((target) => target.tab.name === tab.name)) return known;

  const views = buildNodeViews(displayGraph(workflow).workflow, definitions, {
    showControlNodes: true,
    showUnlinkedNodes: true,
  });
  const targets = imageTargetsOf(views, tab);
  byDefinitions.set(definitions, targets);
  return targets;
}

function tabNameOf(name: string): string {
  return name.length === 0 ? t('run.report.untitledTab') : name;
}
