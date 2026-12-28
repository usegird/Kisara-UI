import { modelFileIndex, type ModelFile } from '@/graph/model-files';
import type { ModelFolder } from '@/store/use-model-files-store';

export function modelFile(name: string, overrides: Partial<ModelFile> = {}): ModelFile {
  return { name, pathIndex: 0, modified: null, created: null, size: null, ...overrides };
}

export function modelFolder(files: readonly ModelFile[]): ModelFolder {
  const index = modelFileIndex(files);
  return { status: 'ready', files, index, seen: new Set(index.keys()), error: null };
}
