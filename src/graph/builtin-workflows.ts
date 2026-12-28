import { definitionOf } from '@/graph/frontend-nodes/frontend-nodes';
import { parseWorkflow } from '@/graph/normalize';
import type { TemplateSection, WorkflowTemplate } from '@/graph/template-filter';
import {
  subgraphDefinitions,
  type NodeDefinitionMap,
  type Workflow,
  type WorkflowNode,
} from '@/graph/types';
import { t, type MessageKey } from '@/i18n';

interface BuiltinWorkflow {
  readonly name: string;
  readonly title: MessageKey;
  readonly description: MessageKey;
  readonly requirements: MessageKey;
  readonly load: () => Promise<unknown>;
}

export const LTX_I2V_NAME = 'kisara-ltx-i2v';

const BUILTIN_WORKFLOWS: readonly BuiltinWorkflow[] = [
  {
    name: 'kisara-sdxl-a1111',
    title: 'comfy.template.builtin.sdxlA1111.title',
    description: 'comfy.template.builtin.sdxlA1111.description',
    requirements: 'comfy.template.builtin.sdxlA1111.requirements',
    load: () => import('@/graph/builtin/sdxl-a1111.json').then((module) => module.default),
  },
  {
    name: 'kisara-sdxl-i2i-upscale',
    title: 'comfy.template.builtin.sdxlI2iUpscale.title',
    description: 'comfy.template.builtin.sdxlI2iUpscale.description',
    requirements: 'comfy.template.builtin.sdxlI2iUpscale.requirements',
    load: () => import('@/graph/builtin/sdxl-i2i-upscale.json').then((module) => module.default),
  },
  {
    name: LTX_I2V_NAME,
    title: 'comfy.template.builtin.ltxI2v.title',
    description: 'comfy.template.builtin.ltxI2v.description',
    requirements: 'comfy.template.builtin.ltxI2v.requirements',
    load: () => import('@/graph/builtin/ltx-i2v.json').then((module) => module.default),
  },
];

export function builtinTemplateSection(): TemplateSection {
  return {
    title: t('comfy.template.builtinCategory'),
    templates: BUILTIN_WORKFLOWS.map(toTemplate),
  };
}

export function loadBuiltinWorkflow(template: WorkflowTemplate): Promise<unknown> | null {
  if (template.builtin !== true) return null;
  return BUILTIN_WORKFLOWS.find((entry) => entry.name === template.name)?.load() ?? null;
}

export async function missingBuiltinNodes(
  name: string,
  definitions: NodeDefinitionMap,
): Promise<readonly string[] | null> {
  const entry = BUILTIN_WORKFLOWS.find((candidate) => candidate.name === name);
  if (entry === undefined) return null;
  try {
    return missingNodeTypesOf(nodeTypesOf(parseWorkflow(await entry.load())), definitions);
  } catch {
    return null;
  }
}

export function missingNodeTypesOf(
  types: readonly string[],
  definitions: NodeDefinitionMap,
): string[] {
  return types.filter((type) => definitionOf(definitions, type) === undefined);
}

export function nodeTypesOf(workflow: Workflow): string[] {
  const subgraphIds = new Set(subgraphDefinitions(workflow).map((subgraph) => subgraph.id));
  const types = new Set<string>();
  for (const node of allNodesOf(workflow)) {
    if (typeof node.type === 'string' && !subgraphIds.has(node.type)) types.add(node.type);
  }
  return [...types];
}

function allNodesOf(workflow: Workflow): WorkflowNode[] {
  return [
    ...workflow.nodes,
    ...subgraphDefinitions(workflow).flatMap((subgraph) =>
      Array.isArray(subgraph.nodes) ? subgraph.nodes : [],
    ),
  ];
}

function toTemplate(entry: BuiltinWorkflow): WorkflowTemplate {
  return {
    name: entry.name,
    title: t(entry.title),
    description: t(entry.description),
    requirements: t(entry.requirements),
    tags: [],
    models: [],
    mediaType: 'none',
    mediaSubtype: '',
    date: null,
    usage: null,
    size: null,
    builtin: true,
  };
}
