import type { NodeView } from '@/graph/rows';
import { displayGraph } from '@/graph/subgraph-display';
import type { NodeId } from '@/graph/types';
import { useProposalFace } from '@/hooks/flow/use-proposal';
import { cachedNodeViews } from '@/store/kit/node-views-cache';
import { useDefinitionsStore } from '@/store/use-definitions-store';
import { useGraphStore } from '@/store/use-graph-store';
import { useSettingsStore } from '@/store/use-settings-store';

const NOTHING_HIDDEN: ReadonlySet<NodeId> = new Set();

export function useNodeViews(
  options: { readonly includeHidden?: boolean; readonly proposal?: boolean } = {},
): readonly NodeView[] {
  const base = useGraphStore((state) => state.workflow);
  const face = useProposalFace();
  const workflow = options.proposal === true ? (face?.workflow ?? base) : base;
  const definitions = useDefinitionsStore((state) => state.definitions);
  const all = options.includeHidden === true;
  const showControlNodes = useSettingsStore((state) => all || state.showControlNodes);
  const showUnlinkedNodes = useSettingsStore((state) => all || state.showUnlinkedNodes);
  const hiddenCandidates = useGraphStore((state) => state.hiddenCandidates);

  return workflow
    ? cachedNodeViews(displayGraph(workflow).workflow, definitions, {
        showControlNodes,
        showUnlinkedNodes,
        hiddenCandidates: workflow === base ? hiddenCandidates : NOTHING_HIDDEN,
      })
    : [];
}
