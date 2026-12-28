import { beforeAll, describe, expect, it } from 'vitest';

import { appInputOrder } from '@/graph/app-input-order';
import { LTX_I2V_NAME } from '@/graph/builtin-workflows';
import { groupMembership } from '@/graph/groups';
import { linkIndex } from '@/graph/link-read';
import { workflowModels } from '@/graph/missing-models';
import { rectOf } from '@/graph/node-box';
import { arrangeByProcessing, DEFAULT_ORDER_LAYOUT } from '@/graph/order';
import { toApiPrompt } from '@/graph/to-api-prompt';
import { nodeInputs, type Workflow, type WorkflowNode } from '@/graph/types';

import { loadBuiltin } from '../helpers/builtin-workflow';
import { loadDefinitions } from '../helpers/fixtures';

let workflow: Workflow;
beforeAll(async () => {
  workflow = await loadBuiltin(LTX_I2V_NAME);
});

function titled(title: string): WorkflowNode {
  const found = workflow.nodes.find((node) => node.title === title);
  if (!found) throw new Error(`no node titled ${title}`);
  return found;
}

function sourcesOf(target: WorkflowNode): Record<string, string | undefined> {
  const links = linkIndex(workflow.links);
  const entries = nodeInputs(target).map((input) => {
    const origin = workflow.nodes.find((node) => node.id === links.get(input.link ?? -1)?.originId);
    return [input.name, origin?.title ?? origin?.type];
  });
  return Object.fromEntries(entries) as Record<string, string | undefined>;
}

function valuesOf(node: WorkflowNode): unknown[] {
  return Array.isArray(node.widgets_values) ? node.widgets_values : [];
}

describe('LTX-2.3 i2v', () => {
  it('本体のノードだけで、実行の形に変えても止まる注意・値をずらす注意が出ない', () => {
    const { prompt, diagnostics } = toApiPrompt(workflow, loadDefinitions());

    const blocking = diagnostics.filter((item) => item.code !== 'unresolved-widgets');
    expect(blocking.map((item) => `${item.code}:${item.classType}`)).toEqual([]);
    expect(Object.keys(prompt)).toHaveLength(workflow.nodes.length);
  });

  it.each([true, false])('並べ直すと、どの線も左から右へ流れる（原点から: %s）', (fromOrigin) => {
    const laid = arrangeByProcessing(workflow, DEFAULT_ORDER_LAYOUT, { fromOrigin });
    const rects = new Map(laid.nodes.map((node) => [node.id, rectOf(node, DEFAULT_ORDER_LAYOUT)]));
    const backward = [...linkIndex(laid.links).values()].filter(
      ({ originId, targetId }) =>
        (rects.get(originId)?.right ?? NaN) > (rects.get(targetId)?.left ?? NaN),
    );

    expect(backward.map((link) => `${link.originId}>${link.targetId}`)).toEqual([]);
    const again = arrangeByProcessing(laid, DEFAULT_ORDER_LAYOUT, { fromOrigin });
    expect(again.nodes.map((node) => node.pos)).toEqual(laid.nodes.map((node) => node.pos));
  });

  it('並べ直すと、モデルと条件は First Pass のすぐ左に来て、幅と高さの式は縦に並ぶ', () => {
    const laid = arrangeByProcessing(workflow, DEFAULT_ORDER_LAYOUT, { fromOrigin: true });
    const rect = (title: string) => {
      const node = laid.nodes.find((item) => item.title === title || item.type === title);
      if (!node) throw new Error(`no node ${title}`);
      return rectOf(node, DEFAULT_ORDER_LAYOUT);
    };
    const { gap } = DEFAULT_ORDER_LAYOUT;
    const firstPass = Math.min(
      ...['EmptyLTXVLatentVideo', 'First Pass'].map((title) => rect(title).left),
    );
    const right = rect('Distilled LoRA').right;

    expect(firstPass - right).toBe(gap + 10);
    expect(rect('LTXVConditioning').right + 10).toBe(right);
    expect(rect('Distilled LoRA').left - rect('CheckpointLoaderSimple').right).toBe(gap);
    expect(rect('First Pass width').left).toBe(rect('First Pass height').left);
    expect(rect('Output width').left).toBe(rect('Output height').left);
    expect(rect('Output width').top).toBe(rect('First Pass width').top);
    expect(rect('Output height').top).toBe(rect('First Pass height').top);
  });

  it('条件付けは 1 つのグループに入れ、Length・モデル・画像はどのグループにも入れない', () => {
    const membership = groupMembership(workflow);
    const groupOf = (name: string): string | undefined => {
      const node = workflow.nodes.find((item) => item.title === name || item.type === name);
      const index = node && membership.get(node.id);
      const groups = (workflow.groups ?? []) as readonly { title?: string }[];
      return index === undefined ? undefined : groups[index]?.title;
    };
    const conditioning = [
      'LTXAVTextEncoderLoader',
      'Prompt',
      'Negative prompt',
      'LTXVConditioning',
    ];

    expect(conditioning.map(groupOf)).toEqual(conditioning.map(() => 'Conditioning'));
    expect(['Length', 'CheckpointLoaderSimple', 'Distilled LoRA', 'Image'].map(groupOf)).toEqual([
      undefined,
      undefined,
      undefined,
      undefined,
    ]);
  });

  it('音声の If/Else Switch はどれも Generate audio で切り替え、切ると映像だけの枝を選ぶ', () => {
    const audio = [
      'Audio in first pass',
      'Video of first pass',
      'Audio in upscale pass',
      'Video to decode',
      'Video with audio',
    ];
    const falseBranches = audio.map((title) => sourcesOf(titled(title)));

    expect(falseBranches.every((sources) => sources.switch === 'Generate audio')).toBe(true);
    expect(falseBranches.map((sources) => sources.on_false)).toEqual([
      'LTXVImgToVideoInplace',
      'First Pass',
      'LTXVImgToVideoInplace',
      'Upscale',
      'Video',
    ]);
    expect(valuesOf(titled('Generate audio'))).toEqual([false]);
  });

  it('拡大は Upscale 1.5x で入り切りし、Raise upscale to 2x で拡大モデルを選ぶ', () => {
    expect(sourcesOf(titled('Upscale'))).toMatchObject({
      switch: 'Upscale 1.5x',
      on_false: 'First Pass',
      on_true: 'Upscale Pass',
    });
    expect(sourcesOf(titled('Upscale model')).switch).toBe('Raise upscale to 2x');
    expect(sourcesOf(titled('Output width'))['values.a']).toBe('First Pass width');
    const resize = workflow.nodes.find((node) => node.type === 'ResizeImageMaskNode');
    expect(resize === undefined ? {} : sourcesOf(resize)).toMatchObject({
      'resize_type.width': 'Output width',
      'resize_type.height': 'Output height',
    });
  });

  it('既定の値は設計の表のとおり', () => {
    expect(['Width', 'Height', 'Length'].map((title) => valuesOf(titled(title))[0])).toEqual([
      576, 1024, 121,
    ]);
    expect(valuesOf(titled('Upscale 1.5x'))).toEqual([true]);
    expect(valuesOf(titled('Raise upscale to 2x'))).toEqual([true]);
    expect(valuesOf(titled('Distilled LoRA'))[1]).toBe(0.5);
    const windows = workflow.nodes.find((node) => node.type === 'LTXVContextWindows');
    expect(windows === undefined ? [] : valuesOf(windows)).toEqual([
      121,
      40,
      'standard_uniform',
      1,
      false,
      'pyramid',
      true,
      true,
      false,
    ]);
    const sigmas = workflow.nodes.filter((node) => node.type === 'ManualSigmas').map(valuesOf);
    expect(sigmas.map((values) => String(values[0]).split(',').length - 1)).toEqual([8, 3]);
  });

  it('ファイルを選ぶ欄のモデルを、取得先と一緒に名指しする', () => {
    const named = workflowModels(workflow).map((model) => `${model.directory}:${model.selected}`);

    expect([...new Set(named)].sort()).toEqual([
      'checkpoints:ltx-2.3-22b-dev-fp8.safetensors',
      'latent_upscale_models:ltx-2.3-spatial-upscaler-x1.5-1.0.safetensors',
      'latent_upscale_models:ltx-2.3-spatial-upscaler-x2-1.1.safetensors',
      'loras:ltx_2.3_22b_distilled_1.1_lora_dynamic_fro09_avg_rank_111_bf16.safetensors',
      'text_encoders:gemma_3_12B_it_fp4_mixed.safetensors',
    ]);
  });

  it('アプリ入力は画像・プロンプト・大きさ・拡大・長さと音声・Negative の順', () => {
    const titles = appInputOrder(workflow).map((ref) => {
      const node = workflow.nodes.find((entry) => entry.id === ref.nodeId);
      return node?.title ?? node?.type;
    });

    expect(titles).toEqual([
      'Image',
      'Prompt',
      'Width',
      'Height',
      'Upscale 1.5x',
      'Raise upscale to 2x',
      'Length',
      'Generate audio',
      'Negative prompt',
    ]);
  });
});
