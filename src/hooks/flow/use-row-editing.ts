import { definitionOf } from '@/graph/frontend-nodes/frontend-nodes';
import { borrowedDefinition } from '@/graph/frontend-nodes/value-definition';
import type { NodeRow, RowTarget } from '@/graph/rows';
import type { NodeDefinition, NodeDefinitionMap, NodeId } from '@/graph/types';
import { useComfyTarget } from '@/hooks/comfy/use-comfy-target';
import { useDefinitionsStore } from '@/store/use-definitions-store';
import { useGraphStore } from '@/store/use-graph-store';

export function useRowEditing(): {
  readonly commitValue: (row: NodeRow, value: unknown) => void;
  readonly resizeText: (row: NodeRow, height: number) => void;
  readonly needOptions: (row: NodeRow) => void;
  readonly addEntrance: (nodeId: NodeId, widgetName: string) => void;
} {
  const setWidgetValue = useGraphStore((state) => state.setWidgetValue);
  const setProxyWidgetValue = useGraphStore((state) => state.setProxyWidgetValue);
  const setOuterWidgetValue = useGraphStore((state) => state.setOuterWidgetValue);
  const setMultilineHeight = useGraphStore((state) => state.setMultilineHeight);
  const definitions = useDefinitionsStore((state) => state.definitions);
  const ensureOptions = useDefinitionsStore((state) => state.ensureOptions);
  const baseUrl = useComfyTarget();
  const addSubgraphEntrance = useGraphStore((state) => state.addSubgraphEntrance);

  const commitValue = (row: NodeRow, value: unknown): void => {
    const target = row.target;
    if (!target) return;

    if (target.kind === 'node') {
      const definition = targetDefinition(definitions, target);
      if (definition) setWidgetValue(target.nodeId, definition, row.widgetName, value);
      return;
    }
    if (target.kind === 'instance') {
      setOuterWidgetValue(target.nodeId, target.slot, value);
      return;
    }

    const innerDefinition = definitions.get(target.innerClassType);
    if (innerDefinition) {
      setProxyWidgetValue(
        {
          subgraphId: target.subgraphId,
          innerNodeId: target.innerNodeId,
          innerDefinition,
          widgetName: target.widgetName ?? row.widgetName,
        },
        value,
      );
    }
  };

  const resizeText = (row: NodeRow, height: number): void => {
    const target = row.target;
    if (target?.kind !== 'node') return;

    const definition = targetDefinition(definitions, target);
    if (definition) setMultilineHeight(target.nodeId, definition, height);
  };

  const needOptions = (row: NodeRow): void => {
    const target = row.target;
    if (!target || baseUrl.length === 0) return;

    const className =
      target.kind === 'node'
        ? (target.borrowed?.classType ?? target.classType)
        : target.innerClassType;
    void ensureOptions(baseUrl, className);
  };

  const addEntrance = (nodeId: NodeId, widgetName: string): void =>
    addSubgraphEntrance(nodeId, widgetName, definitions);

  return { commitValue, resizeText, needOptions, addEntrance };
}

function targetDefinition(
  definitions: NodeDefinitionMap,
  target: Extract<RowTarget, { kind: 'node' }>,
): NodeDefinition | undefined {
  return target.borrowed
    ? borrowedDefinition(definitions, target.borrowed)
    : definitionOf(definitions, target.classType);
}
