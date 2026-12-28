import { conversionOf, type NodeConversion } from '@/graph/node-convert/node-convert';
import type { NodeId } from '@/graph/types';
import { useDefinitionsStore } from '@/store/use-definitions-store';
import { useGraphStore } from '@/store/use-graph-store';
import { useRunReportStore } from '@/store/use-run-report-store';
import { useTabsStore } from '@/store/use-tabs-store';

interface NodeConversionControl {
  readonly conversion: NodeConversion | null;
  readonly convert: () => void;
}

export function useNodeConversion(nodeId: NodeId): NodeConversionControl {
  const workflow = useGraphStore((state) => state.workflow);
  const definitions = useDefinitionsStore((state) => state.definitions);
  const conversion = workflow === null ? null : conversionOf(workflow, nodeId, definitions);

  const convert = (): void => {
    if (conversion === null) return;
    useGraphStore.getState().convertNode(nodeId, definitions);
    const tabId = useTabsStore.getState().activeId;
    useRunReportStore.getState().dropDiagnostics(tabId, conversion.nodeIds);
  };
  return { conversion, convert };
}
