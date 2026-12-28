import { createNode, withNewNode } from '@/graph/create-node';
import { linkIndex } from '@/graph/link-read';
import { addLink, removeNode, removeNodeKeepingLinks } from '@/graph/links';
import type { NodeConverter } from '@/graph/node-convert/convert-types';
import {
  NODE_MODE,
  nodeInputs,
  nodeOutputs,
  type NodeDefinition,
  type NodeId,
  type ResolvedLink,
  type Workflow,
  type WorkflowNode,
} from '@/graph/types';
import { widgetValueList, writeWidgetValue } from '@/graph/widgets';
import { nextNodeId } from '@/graph/workflow-ids';
import { finiteNumber, isRecord } from '@/lib/guards';

const SOURCE_TYPE = 'Power Lora Loader (rgthree)';
const LORA_TYPE = 'LoraLoader';
const MODEL_ONLY_TYPE = 'LoraLoaderModelOnly';
const NO_LORA = 'None';
const STEP_X = 10;

interface LoraRow {
  readonly on: boolean;
  readonly lora: string;
  readonly model: number;
  readonly clip: number;
}

interface Ends {
  readonly model: ResolvedLink;
  readonly clip: ResolvedLink | null;
  readonly modelOut: readonly ResolvedLink[];
  readonly clipOut: readonly ResolvedLink[];
}

export const powerLoraConverter: NodeConverter = {
  sources: [SOURCE_TYPE],
  plan: (workflow, node, definitions) => {
    const rows = loraRowsOf(node);
    const ends = endsOf(workflow, node);
    if (rows === null || ends === null) return null;
    if (ends.clip === null && ends.clipOut.length > 0) return null;
    const type = ends.clip === null ? MODEL_ONLY_TYPE : LORA_TYPE;
    const target = definitions.get(type);
    if (target === undefined) return null;
    return {
      targets: [type],
      nodeIds: [node.id],
      apply: (current) =>
        rows.length === 0
          ? removeNodeKeepingLinks(current, node.id)
          : chainLoras(current, node, { rows, ends, target }),
    };
  },
};

function chainLoras(
  workflow: Workflow,
  node: WorkflowNode,
  chain: {
    readonly rows: readonly LoraRow[];
    readonly ends: Ends;
    readonly target: NodeDefinition;
  },
): Workflow {
  const { rows, ends, target } = chain;
  let current = removeNode(workflow, node.id);
  let model = { id: ends.model.originId, slot: ends.model.originSlot };
  let clip = ends.clip === null ? null : { id: ends.clip.originId, slot: ends.clip.originSlot };
  for (const [at, row] of rows.entries()) {
    const [x, y] = node.pos;
    const pos: [number, number] = [x + STEP_X * at, y];
    const loader = loraNodeOf(target, nextNodeId(current), row, pos);
    if (loader === null) return workflow;
    current = withNewNode(current, loader);
    current = linkTo(current, model, loader.id, slotOf(loader, 'model'));
    if (clip !== null) current = linkTo(current, clip, loader.id, slotOf(loader, 'clip'));
    model = { id: loader.id, slot: outputSlotOf(loader, 'MODEL') };
    clip = clip === null ? null : { id: loader.id, slot: outputSlotOf(loader, 'CLIP') };
  }
  current = ends.modelOut.reduce((next, link) => linkFrom(next, model, link), current);
  const last = clip;
  return last === null
    ? current
    : ends.clipOut.reduce((next, link) => linkFrom(next, last, link), current);
}

function loraNodeOf(
  target: NodeDefinition,
  id: NodeId,
  row: LoraRow,
  pos: [number, number],
): WorkflowNode | null {
  const created = createNode(target, id, pos);
  const named = writeWidgetValue(created, target, 'lora_name', row.lora);
  const strong = named && writeWidgetValue(named, target, 'strength_model', row.model);
  const written =
    strong && target.name === LORA_TYPE
      ? writeWidgetValue(strong, target, 'strength_clip', row.clip)
      : strong;
  if (!written) return null;
  return row.on ? written : { ...written, mode: NODE_MODE.bypass };
}

function loraRowsOf(node: WorkflowNode): LoraRow[] | null {
  const rows: LoraRow[] = [];
  for (const value of widgetValueList(node)) {
    if (!isRecord(value) || !('lora' in value)) continue;
    const strength = finiteNumber(value.strength);
    if (typeof value.lora !== 'string' || strength === null) return null;
    if (value.lora === NO_LORA || value.lora.length === 0) continue;
    rows.push({
      on: value.on === true,
      lora: value.lora,
      model: strength,
      clip: finiteNumber(value.strengthTwo) ?? strength,
    });
  }
  return rows;
}

function endsOf(workflow: Workflow, node: WorkflowNode): Ends | null {
  const links = linkIndex(workflow.links);
  const incoming = (name: string): ResolvedLink | null => {
    const link = nodeInputs(node).find((input) => input.name === name)?.link;
    return typeof link === 'number' ? (links.get(link) ?? null) : null;
  };
  const outgoing = (name: string): ResolvedLink[] => {
    const slot = nodeOutputs(node).findIndex((output) => output.name === name);
    return [...links.values()].filter(
      (link) => link.originId === node.id && link.originSlot === slot,
    );
  };
  const model = incoming('model');
  if (model === null) return null;
  return { model, clip: incoming('clip'), modelOut: outgoing('MODEL'), clipOut: outgoing('CLIP') };
}

function linkTo(
  workflow: Workflow,
  origin: { readonly id: NodeId; readonly slot: number },
  targetId: NodeId,
  targetSlot: number,
): Workflow {
  return addLink(workflow, { originId: origin.id, originSlot: origin.slot, targetId, targetSlot });
}

function linkFrom(
  workflow: Workflow,
  origin: { readonly id: NodeId; readonly slot: number },
  link: ResolvedLink,
): Workflow {
  return linkTo(workflow, origin, link.targetId, link.targetSlot);
}

function slotOf(node: WorkflowNode, name: string): number {
  return nodeInputs(node).findIndex((input) => input.name === name);
}

function outputSlotOf(node: WorkflowNode, name: string): number {
  return nodeOutputs(node).findIndex((output) => output.name === name);
}
