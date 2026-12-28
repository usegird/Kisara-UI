import { describe, expect, it } from 'vitest';

import { appInputOrder } from '@/graph/app-input-order';
import {
  builtinTemplateSection,
  loadBuiltinWorkflow,
  LTX_I2V_NAME,
  missingBuiltinNodes,
  missingNodeTypesOf,
  nodeTypesOf,
} from '@/graph/builtin-workflows';
import { linkIndex } from '@/graph/link-read';
import { workflowModels } from '@/graph/missing-models';
import { parseWorkflow } from '@/graph/normalize';
import { arrangeByProcessing, DEFAULT_ORDER_LAYOUT } from '@/graph/order';
import { nodeInputs, nodeOutputs, type NodeDefinitionMap, type Workflow } from '@/graph/types';
import { activeNodeIds, readWorkflowTool } from '@/graph/workflow-tool';
import { isRecord } from '@/lib/guards';

import { definition, definitionMap } from '../helpers/definitions';
import { template } from '../helpers/template';
import { bareNode } from '../helpers/workflow';

const TXT2IMG = 'kisara-sdxl-a1111';
const I2I_UPSCALE = 'kisara-sdxl-i2i-upscale';

async function builtin(name: string): Promise<Workflow> {
  const entry = builtinTemplateSection().templates.find((item) => item.name === name);
  if (!entry) throw new Error(`no builtin ${name}`);
  const loading = loadBuiltinWorkflow(entry);
  if (!loading) throw new Error('not builtin');
  return parseWorkflow(await loading);
}

function valuesOf(workflow: Workflow, id: number): unknown[] {
  const values = workflow.nodes.find((entry) => entry.id === id)?.widgets_values;
  return Array.isArray(values) ? values : [];
}

function savedOf(workflow: Workflow, id: number, widget: string): unknown {
  const kisara = isRecord(workflow.extra) ? workflow.extra.kisara : undefined;
  const saved = isRecord(kisara) && isRecord(kisara.values) ? kisara.values : {};
  const entry = saved[String(id)];
  return isRecord(entry) ? entry[widget] : undefined;
}

function linkedFrom(workflow: Workflow, id: number, name: string): number | undefined {
  const input = nodeInputs(workflow.nodes.find((entry) => entry.id === id)).find(
    (slot) => slot.name === name,
  );
  return linkIndex(workflow.links).get(input?.link ?? -1)?.originId;
}

function switchBranchesOf(workflow: Workflow): (number | undefined)[][] {
  const links = linkIndex(workflow.links);
  return workflow.nodes
    .filter((entry) => entry.type === 'ComfySwitchNode')
    .map((entry) => nodeInputs(entry).map((input) => links.get(input.link ?? -1)?.originId));
}

describe('builtinTemplateSection', () => {
  it('同梱の印を付け、サムネイルを持たない', () => {
    const { templates } = builtinTemplateSection();

    expect(templates.map((entry) => entry.name)).toEqual([TXT2IMG, I2I_UPSCALE, LTX_I2V_NAME]);
    expect(templates.every((entry) => entry.builtin === true)).toBe(true);
    expect(templates.every((entry) => entry.mediaType !== 'image')).toBe(true);
    expect(templates.every((entry) => (entry.requirements ?? '').length > 0)).toBe(true);
  });
});

async function definitionsWithout(
  name: string,
  without: readonly string[],
): Promise<NodeDefinitionMap> {
  const types = nodeTypesOf(await builtin(name)).filter((type) => !without.includes(type));
  return definitionMap(...types.map((type) => definition(type, [])));
}

describe('missingBuiltinNodes', () => {
  it('ノード定義に無い種類だけを並べ、全部あれば空', async () => {
    const all = await definitionsWithout(I2I_UPSCALE, []);
    const lacking = await definitionsWithout(I2I_UPSCALE, ['LoadImage']);

    expect(await missingBuiltinNodes(I2I_UPSCALE, all)).toEqual([]);
    expect(await missingBuiltinNodes(I2I_UPSCALE, lacking)).toEqual(['LoadImage']);
  });

  it('subgraph の中のノードも数え、subgraph を指す種類は数えない', () => {
    const workflow: Workflow = {
      nodes: [bareNode({ type: 'sg-1' })],
      links: [],
      definitions: {
        subgraphs: [
          { id: 'sg-1', name: 'inner', nodes: [bareNode({ type: 'KSampler' })], links: [] },
        ],
      },
    };

    expect(nodeTypesOf(workflow)).toEqual(['KSampler']);
  });

  it('標準のワークフローの名前でなければ null', async () => {
    expect(await missingBuiltinNodes('nope', definitionMap())).toBeNull();
  });
});

describe('loadBuiltinWorkflow', () => {
  it('接続先のテンプレートには null を返す（取りに行く側に任せる）', () => {
    expect(loadBuiltinWorkflow(template(TXT2IMG))).toBeNull();
  });

  it.each([TXT2IMG, I2I_UPSCALE, LTX_I2V_NAME])(
    '%s は Workflow JSON として読め、線の両端が揃っている',
    async (name) => {
      const workflow = await builtin(name);
      const links = linkIndex(workflow.links);

      for (const entry of workflow.nodes) {
        for (const input of nodeInputs(entry)) {
          if (input.link == null) continue;
          expect(links.get(input.link)?.targetId).toBe(entry.id);
        }
        for (const output of nodeOutputs(entry)) {
          for (const id of output.links ?? []) expect(links.get(id)?.originId).toBe(entry.id);
        }
      }
    },
  );

  it('txt2img のプロンプトはクオリティタグと場面をつなぎ、Prompt が線で受ける', async () => {
    const workflow = await builtin(TXT2IMG);

    expect(linkedFrom(workflow, 3, 'populated_text')).toBe(15);
    expect(valuesOf(workflow, 3)[2]).toBe('fixed');
    expect(isFilled(savedOf(workflow, 25, 'value'))).toBe(true);
    expect(linkedFrom(workflow, 15, 'string_a')).toBe(25);
    expect(linkedFrom(workflow, 18, 'text')).toBe(25);
    expect(isFilled(savedOf(workflow, 4, 'text'))).toBe(true);
  });

  it.each([TXT2IMG, I2I_UPSCALE])('%s のチェックポイントは SDXL base', async (name) => {
    const workflow = await builtin(name);

    expect(valuesOf(workflow, 1)).toEqual(['sd_xl_base_1.0.safetensors']);
  });

  it('txt2img は場面の例文を持ち、アプリ入力はプロンプトから始まる', async () => {
    const workflow = await builtin(TXT2IMG);

    expect(isFilled(savedOf(workflow, 15, 'string_b'))).toBe(true);
    expect(
      appInputOrder(workflow)
        .slice(0, 3)
        .map((ref) => [ref.nodeId, ref.widgetName]),
    ).toEqual([
      [25, 'value'],
      [15, 'string_b'],
      [4, 'text'],
    ]);
  });

  it('txt2img は LLM に Positive Prompt だけを上書きで渡させる', async () => {
    const workflow = await builtin(TXT2IMG);
    const tool = readWorkflowTool(workflow);

    expect(tool?.name).toBe('generate_image');
    expect(
      tool?.params.map(({ nodeId, input, name, mode }) => [nodeId, input, name, mode]),
    ).toEqual([['15', 'string_b', 'prompt', 'overwrite']]);
    expect(
      appInputOrder(workflow).some((ref) => ref.nodeId === 15 && ref.widgetName === 'string_b'),
    ).toBe(true);
    expect(activeNodeIds(workflow).has(15)).toBe(true);
  });

  it('txt2img の Hires. fix と Face Detailer は If/Else Switch で切ってある', async () => {
    const workflow = await builtin(TXT2IMG);

    expect(switchBranchesOf(workflow)).toEqual([
      [6, 8],
      [9, 11],
    ]);
    expect(savedOf(workflow, 13, 'switch')).toBe(false);
    expect(savedOf(workflow, 14, 'switch')).toBe(false);
    expect(workflow.nodes.filter((entry) => entry.mode !== 0).map((entry) => entry.id)).toEqual([
      12, 17,
    ]);
  });

  it.each([TXT2IMG, I2I_UPSCALE, LTX_I2V_NAME])(
    '%s は、全てのノード座標を再配置しても動かない位置で持つ',
    async (name) => {
      const workflow = await builtin(name);
      const laid = arrangeByProcessing(workflow, DEFAULT_ORDER_LAYOUT, { fromOrigin: true });

      expect(laid.nodes.map((entry) => entry.pos)).toEqual(
        workflow.nodes.map((entry) => entry.pos),
      );
      expect(workflow.nodes.every((entry) => Array.isArray(entry.size))).toBe(true);
    },
  );

  it('txt2img は Save Image の手前の Preview Image で temp に出す', async () => {
    const workflow = await builtin(TXT2IMG);
    const ids = workflow.nodes.map((entry) => entry.id);
    const preview = workflow.nodes.find((entry) => entry.id === 22);

    expect(preview?.type).toBe('PreviewImage');
    expect(preview?.mode).toBe(0);
    expect(ids.indexOf(22)).toBeLessThan(ids.indexOf(12));
    const sources = workflow.links.filter((link) => link[3] === 22).map((link) => link[1]);
    expect(sources).toEqual([14]);
  });

  it('i2i は選んだ画像を拡大して描き直すだけで、標準のノードとプロンプトの空の欄で組む', async () => {
    const workflow = await builtin(I2I_UPSCALE);

    expect([
      linkedFrom(workflow, 6, 'image'),
      linkedFrom(workflow, 7, 'pixels'),
      linkedFrom(workflow, 8, 'latent_image'),
      linkedFrom(workflow, 9, 'samples'),
      linkedFrom(workflow, 10, 'images'),
    ]).toEqual([5, 6, 7, 8, 9]);
    expect(valuesOf(workflow, 3)).toEqual(['']);
    expect(workflow.nodes.some((entry) => entry.type === 'ImpactWildcardEncode')).toBe(false);
    expect(switchBranchesOf(workflow)).toEqual([]);
    expect(appInputOrder(workflow)[0]).toMatchObject({ nodeId: 5, widgetName: 'image' });
    expect(valuesOf(workflow, 10)).toEqual(['KisaraUI/img2img']);
  });

  it.each([TXT2IMG, I2I_UPSCALE])('%s のサンプラーは euler_ancestral・simple', async (name) => {
    const workflow = await builtin(name);
    const samplers = workflow.nodes.filter((entry) => entry.type === 'KSampler');

    for (const entry of samplers) {
      expect(valuesOf(workflow, entry.id).slice(4, 6)).toEqual(['euler_ancestral', 'simple']);
    }
    for (const entry of workflow.nodes.filter((item) => item.type === 'FaceDetailer')) {
      expect(valuesOf(workflow, entry.id).slice(7, 9)).toEqual(['euler_ancestral', 'simple']);
    }
    expect(valuesOf(workflow, 2)).toEqual([-2]);
  });
});

function isFilled(value: unknown): boolean {
  return typeof value === 'string' && value !== '';
}

describe('missingNodeTypesOf', () => {
  it('持っているノード定義に無い種類だけを、受け取った順に並べる', () => {
    const definitions = definitionMap(definition('KnownA', []), definition('KnownB', []));

    expect(missingNodeTypesOf(['Zeta', 'KnownA', 'Alpha', 'KnownB'], definitions)).toEqual([
      'Zeta',
      'Alpha',
    ]);
  });
});

describe('名指しするモデル', () => {
  it('ファイルを選ぶ欄のモデルを、取得先と置き場の種別と一緒に名指しする', async () => {
    const named = workflowModels(await builtin(TXT2IMG)).map(
      (model) => `${model.directory}:${model.selected}:${String(model.linkable)}`,
    );
    expect(named.sort()).toEqual([
      'checkpoints:sd_xl_base_1.0.safetensors:true',
      'loras:dmd2_sdxl_4step_lora.safetensors:true',
      'ultralytics:bbox/face_yolov8m.pt:true',
    ]);
    const upscale = workflowModels(await builtin(I2I_UPSCALE));
    expect(upscale.map((model) => model.selected)).toEqual(['sd_xl_base_1.0.safetensors']);
  });
});
