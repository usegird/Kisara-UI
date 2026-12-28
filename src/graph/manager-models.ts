import { isHttpsUrl, sourcePageOf, type WorkflowModel } from '@/graph/missing-models';
import { modelFileNameOf, normalizeModelName } from '@/graph/model-files';

const FILE_LIKE = /\.[a-z0-9]{2,12}$/iu;

const DEFAULT_SAVE_PATH = 'default';

const DEFAULT_FOLDERS: Readonly<Record<string, string>> = {
  checkpoints: 'checkpoints',
  checkpoint: 'checkpoints',
  unclip: 'checkpoints',
  text_encoders: 'text_encoders',
  clip: 'text_encoders',
  vae: 'vae',
  lora: 'loras',
  't2i-adapter': 'controlnet',
  't2i-style': 'controlnet',
  controlnet: 'controlnet',
  clip_vision: 'clip_vision',
  gligen: 'gligen',
  upscale: 'upscale_models',
  embedding: 'embeddings',
  embeddings: 'embeddings',
  unet: 'diffusion_models',
  diffusion_model: 'diffusion_models',
};

export interface ManagerModel {
  readonly filename: string;
  readonly url: string;
  readonly savePath: string;
  readonly type: string;
}

export interface ManagerModelList {
  readonly models: readonly ManagerModel[];
  readonly loading: boolean;
  readonly error: string | null;
}

export const NO_MANAGER_MODELS: ManagerModelList = { models: [], loading: false, error: null };

export function findManagerModel(
  models: readonly ManagerModel[],
  name: string,
): ManagerModel | undefined {
  const target = modelFileNameOf(name);
  return models.find((model) => model.filename === target);
}

export function withManagerSource<T extends WorkflowModel>(model: T, list: ManagerModelList): T {
  if (model.url !== null) return model;
  const found = findManagerModel(list.models, model.name);
  if (found !== undefined) return { ...model, ...sourceOf(found), estimated: true };
  if (list.loading) return { ...model, lookingUp: true };
  return list.error === null ? model : { ...model, lookupError: list.error };
}

export function rejectedManagerModel(
  models: readonly ManagerModel[],
  promptNodeId: string,
  message: string,
): WorkflowModel | undefined {
  for (const value of quotedValuesOf(message)) {
    const found = findManagerModel(models, value);
    const folder = found === undefined ? null : folderOf(found);
    if (found === undefined || folder === null) continue;
    const name = normalizeModelName(value);
    const cut = name.lastIndexOf('/');
    return {
      promptNodeId,
      name,
      selected: value,
      directory: cut < 0 ? folder : `${folder}/${name.slice(0, cut)}`,
      ...sourceOf(found),
      disabled: false,
      estimated: true,
    };
  }
  return undefined;
}

export function rejectedSourceOf(
  named: WorkflowModel | undefined,
  given: ManagerModelList | undefined,
  promptNodeId: string,
  message: string,
): WorkflowModel | undefined {
  const list = given ?? NO_MANAGER_MODELS;
  if (named !== undefined) return withManagerSource(named, list);
  const found = rejectedManagerModel(list.models, promptNodeId, message);
  if (found !== undefined || (!list.loading && list.error === null)) return found;
  const value = quotedValuesOf(message).find((quoted) => FILE_LIKE.test(quoted));
  if (value === undefined) return undefined;
  const name = normalizeModelName(value);
  const status = list.loading ? { lookingUp: true } : { lookupError: list.error ?? '' };
  return {
    ...status,
    promptNodeId,
    name,
    selected: value,
    directory: '',
    url: null,
    linkable: false,
    disabled: false,
  };
}

function sourceOf(model: ManagerModel): Pick<WorkflowModel, 'url' | 'linkable'> {
  const url = sourcePageOf(model.url);
  return { url, linkable: isHttpsUrl(url) };
}

function folderOf(model: ManagerModel): string | null {
  if (model.savePath !== DEFAULT_SAVE_PATH) {
    const first = normalizeModelName(model.savePath).split('/')[0] ?? '';
    return first.length === 0 || first === '..' ? null : first;
  }
  const folder = DEFAULT_FOLDERS[model.type.toLowerCase()];
  return folder ?? null;
}

function quotedValuesOf(message: string): string[] {
  return [...message.matchAll(/'([^']+)'/gu)].map((match) => match[1] ?? '');
}
