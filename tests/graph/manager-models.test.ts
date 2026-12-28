import { describe, expect, it } from 'vitest';

import {
  findManagerModel,
  rejectedManagerModel,
  rejectedSourceOf,
  withManagerSource,
  type ManagerModel,
} from '@/graph/manager-models';
import type { WorkflowModel } from '@/graph/missing-models';

const LORA: ManagerModel = {
  filename: 'detail.safetensors',
  url: 'https://huggingface.co/a/b/resolve/main/loras/detail.safetensors',
  savePath: 'default',
  type: 'lora',
};
const PLAIN: ManagerModel = {
  filename: 'plain.pt',
  url: 'http://example.com/plain.pt',
  savePath: 'upscale_models/x',
  type: 'upscale',
};
const ODD: ManagerModel = {
  filename: 'odd.bin',
  url: 'https://x/odd',
  savePath: 'default',
  type: '?',
};

const NAMED: WorkflowModel = {
  promptNodeId: '4',
  name: 'sub/detail.safetensors',
  selected: 'sub/detail.safetensors',
  directory: 'loras',
  url: null,
  linkable: false,
  disabled: false,
};

describe('一覧の突き合わせ', () => {
  it('フォルダを除いたファイル名で引く', () => {
    expect(findManagerModel([PLAIN, LORA], 'x\\detail.safetensors')).toBe(LORA);
    expect(findManagerModel([LORA], 'other.safetensors')).toBeUndefined();
  });

  it('ワークフローに取得先が無いときだけ一覧の取得先を添え、置き場は変えない', () => {
    const filled = withManagerSource(NAMED, { models: [LORA], loading: false, error: null });
    expect([filled.directory, filled.url, filled.estimated]).toEqual([
      'loras',
      'https://huggingface.co/a/b/tree/main/loras',
      true,
    ]);
    const written = { ...NAMED, url: 'https://own' };
    expect(withManagerSource(written, { models: [LORA], loading: false, error: null })).toBe(
      written,
    );
  });
});

describe('断られた理由から', () => {
  it('引用符の中の値のフォルダを置き場に足し、default は種類の置き場にする', () => {
    const model = rejectedManagerModel(
      [LORA],
      '7',
      "Value not in list: lora_name: 'sub/detail.safetensors' not in (list of length 3)",
    );
    expect([model?.promptNodeId, model?.directory, model?.selected]).toEqual([
      '7',
      'loras/sub',
      'sub/detail.safetensors',
    ]);
  });

  it('http の取得先はリンクにせず、置き場を決められない項目と一致しない値には添えない', () => {
    const plain = rejectedManagerModel([PLAIN], '1', "x: 'plain.pt' not in (list)");
    expect([plain?.directory, plain?.linkable]).toEqual(['upscale_models', false]);
    expect(rejectedManagerModel([ODD], '1', "x: 'odd.bin' not in (list)")).toBeUndefined();
    expect(rejectedManagerModel([LORA], '1', 'no quoted value')).toBeUndefined();
  });
});

describe('一覧を取り寄せている間', () => {
  const LOADING = { models: [], loading: true, error: null };

  it('ファイルらしい値が理由に出ている断られた行と、取得先の無い足りないモデルに探している印を付ける', () => {
    const message = "Value not in list: ckpt_name: 'sd_xl_base_1.0.safetensors' not in (list)";
    const looking = rejectedSourceOf(undefined, LOADING, '1', message);
    expect([looking?.lookingUp, looking?.url, looking?.directory]).toEqual([true, null, '']);
    expect(withManagerSource(NAMED, LOADING).lookingUp).toBe(true);
  });

  it('ファイルらしくない値・取り寄せていないときは印を付けない', () => {
    expect(
      rejectedSourceOf(undefined, LOADING, '1', "sampler: 'euler' not in (list)"),
    ).toBeUndefined();
    const idle = { models: [], loading: false, error: null };
    expect(
      rejectedSourceOf(undefined, idle, '1', "x: 'a.safetensors' not in (list)"),
    ).toBeUndefined();
    expect(withManagerSource(NAMED, idle).lookingUp).toBeUndefined();
  });
});

describe('一覧を取れなかったとき', () => {
  it('ファイルらしい値の断られた行と、取得先の無い足りないモデルに取れなかった理由を付ける', () => {
    const failed = { models: [], loading: false, error: '届きません' };
    const message = "Value not in list: ckpt_name: 'sd_xl_base_1.0.safetensors' not in (list)";
    expect(rejectedSourceOf(undefined, failed, '1', message)?.lookupError).toBe('届きません');
    expect(withManagerSource(NAMED, failed).lookupError).toBe('届きません');
    expect(
      rejectedSourceOf(undefined, failed, '1', "sampler: 'euler' not in (list)"),
    ).toBeUndefined();
  });
});
