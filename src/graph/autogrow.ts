import {
  nodeInputs,
  subgraphDefinitions,
  type AutogrowSpec,
  type InputDefinition,
  type NodeDefinitionMap,
  type NodeId,
  type Workflow,
  type WorkflowLink,
  type WorkflowNode,
  type WorkflowNodeInput,
} from '@/graph/types';

const ORDINAL_PATTERN = /^(.*?)(\d+)$/;

interface AutogrowGroup {
  readonly name: string;
  readonly spec: AutogrowSpec;
}

interface PlacedInput {
  readonly input: WorkflowNodeInput;
  readonly from: number | null;
}

export function withAutogrowSlots(workflow: Workflow, definitions: NodeDefinitionMap): Workflow {
  if (definitions.size === 0) return workflow;
  const root = growLevel(workflow.nodes, workflow.links, definitions);
  const subgraphs = subgraphDefinitions(workflow);
  const nextSubgraphs = subgraphs.map((subgraph) => {
    const inner = growLevel(subgraph.nodes, subgraph.links, definitions);
    return inner === null ? subgraph : { ...subgraph, nodes: inner.nodes, links: inner.links };
  });
  const subgraphsChanged = nextSubgraphs.some((subgraph, index) => subgraph !== subgraphs[index]);
  if (root === null && !subgraphsChanged) return workflow;
  return {
    ...workflow,
    ...(root === null ? {} : { nodes: root.nodes, links: root.links }),
    ...(subgraphsChanged
      ? { definitions: { ...workflow.definitions, subgraphs: nextSubgraphs } }
      : {}),
  };
}

function growLevel<L extends WorkflowLink>(
  nodes: WorkflowNode[],
  links: L[],
  definitions: NodeDefinitionMap,
): { nodes: WorkflowNode[]; links: L[] } | null {
  let nextLinks = links;
  let changed = false;
  const nextNodes = nodes.map((node) => {
    const groups = autogrowGroupsOf(definitions.get(node.type)?.inputs ?? []);
    if (groups.length === 0) return node;
    const before = nodeInputs(node);
    const placed = groups.reduce<PlacedInput[]>(
      (current, group) => growGroup(current, group),
      before.map((input, slot) => ({ input, from: slot })),
    );
    const same =
      placed.length === before.length &&
      placed.every((entry, slot) => entry.from === slot && entry.input === before[slot]);
    if (same) return node;
    changed = true;
    nextLinks = movedLinks(nextLinks, node.id, placed);
    return { ...node, inputs: placed.map((entry) => entry.input) };
  });
  return changed ? { nodes: nextNodes, links: nextLinks } : null;
}

function autogrowGroupsOf(inputs: readonly InputDefinition[]): AutogrowGroup[] {
  return inputs.flatMap((input): AutogrowGroup[] => {
    const nested = (input.branches ?? []).flatMap((branch) => autogrowGroupsOf(branch.inputs));
    const spec = input.autogrow;
    const growable =
      spec !== undefined && spec.inputs.length > 0 && spec.inputs.every((entry) => !entry.isWidget);
    return growable ? [{ name: input.name, spec }, ...nested] : nested;
  });
}

function growGroup(entries: PlacedInput[], group: AutogrowGroup): PlacedInput[] {
  const { name, spec } = group;
  const first = spec.inputs[0];
  if (first === undefined) return entries;
  const existing = new Map<string, PlacedInput>();
  const members: number[] = [];
  entries.forEach((entry, index) => {
    const slot =
      entry.input.name === name
        ? { key: first.name, ordinal: 0 }
        : slotOf(name, spec, entry.input.name);
    if (slot === null) return;
    members.push(index);
    const id = slotId(slot.key, slot.ordinal);
    if (!existing.has(id) || entry.input.name !== name) existing.set(id, entry);
  });
  const at = members[0];
  if (at === undefined) return entries;
  const linked = [...existing.entries()].flatMap(([id, entry]) =>
    entry.input.link === null ? [] : [ordinalOf(id)],
  );
  const count = Math.min(spec.max, Math.max(spec.min, Math.max(-1, ...linked) + 1) + 1);
  const grown: PlacedInput[] = [];
  for (let ordinal = 0; ordinal < count; ordinal += 1) {
    for (const input of spec.inputs) {
      const slotName = slotNameOf(name, spec, input.name, ordinal);
      if (slotName === null) continue;
      const kept = existing.get(slotId(input.name, ordinal));
      grown.push(
        kept === undefined
          ? { input: { name: slotName, type: input.type, link: null }, from: null }
          : { input: renamed(kept.input, slotName, input.type), from: kept.from },
      );
    }
  }
  const gone = new Set(members);
  return [
    ...entries.slice(0, at).filter((_, index) => !gone.has(index)),
    ...grown,
    ...entries.slice(at).filter((_, index) => !gone.has(index + at)),
  ];
}

function slotOf(
  name: string,
  spec: AutogrowSpec,
  slotName: string,
): { key: string; ordinal: number } | null {
  if (!slotName.startsWith(`${name}.`)) return null;
  const base = slotName.slice(name.length + 1);
  const first = spec.inputs[0];
  if (first === undefined) return null;
  if (spec.names !== undefined) {
    const ordinal = spec.names.indexOf(base);
    return ordinal < 0 ? null : { key: first.name, ordinal };
  }
  const match = ORDINAL_PATTERN.exec(base);
  if (match === null) return null;
  const [, head = '', digits = ''] = match;
  const ordinal = Number(digits);
  if (ordinal >= spec.max) return null;
  if (spec.inputs.length === 1)
    return head === (spec.prefix ?? '') ? { key: first.name, ordinal } : null;
  return spec.inputs.some((input) => input.name === head) ? { key: head, ordinal } : null;
}

function slotNameOf(name: string, spec: AutogrowSpec, key: string, ordinal: number): string | null {
  if (spec.names !== undefined) {
    const base = spec.names[ordinal];
    return base === undefined ? null : `${name}.${base}`;
  }
  const head = spec.inputs.length === 1 ? (spec.prefix ?? '') : key;
  return `${name}.${head}${String(ordinal)}`;
}

function renamed(input: WorkflowNodeInput, name: string, type: string): WorkflowNodeInput {
  return input.name === name && input.type === type ? input : { ...input, name, type };
}

function movedLinks<L extends WorkflowLink>(
  links: L[],
  nodeId: NodeId,
  placed: PlacedInput[],
): L[] {
  const slotOfOld = new Map<number, number>();
  placed.forEach((entry, slot) => {
    if (entry.from !== null) slotOfOld.set(entry.from, slot);
  });
  return links.map((link) => {
    if (Array.isArray(link)) {
      if (link[3] !== nodeId) return link;
      const slot = slotOfOld.get(link[4]);
      return slot === undefined || slot === link[4]
        ? link
        : ([link[0], link[1], link[2], link[3], slot, link[5]] as L);
    }
    if (link.target_id !== nodeId) return link;
    const slot = slotOfOld.get(link.target_slot);
    return slot === undefined || slot === link.target_slot ? link : { ...link, target_slot: slot };
  });
}

function slotId(key: string, ordinal: number): string {
  return `${key}#${String(ordinal)}`;
}

function ordinalOf(id: string): number {
  return Number(id.slice(id.lastIndexOf('#') + 1));
}
