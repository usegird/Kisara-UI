import {
  applyModelJsonEdit,
  type ModelJsonEditValue,
  type ModelJsonSource,
} from '@/graph/model-json-edits';
import { useModelFileRead, type ModelReadStatus } from '@/hooks/flow/use-model-file-read';
import { formatComfyFailure } from '@/queue/comfy-failure-text';
import { useModelNotesStore } from '@/store/use-model-notes-store';

interface ModelJsonLoad {
  readonly status: ModelReadStatus;
  readonly source: ModelJsonSource | null;
  readonly error: string | null;
}

type SaveModelJson = (key: string, value: ModelJsonEditValue) => Promise<string | null>;

export interface ModelJsonState extends ModelJsonLoad {
  readonly save: SaveModelJson;
}

const IDLE: ModelJsonLoad = { status: 'idle', source: null, error: null };
const LOADING: ModelJsonLoad = { status: 'loading', source: null, error: null };

export function useModelJson(folder: string, filename: string | null): ModelJsonState {
  const readJson = useModelNotesStore((state) => state.readJson);
  const saveJsonEdits = useModelNotesStore((state) => state.saveJsonEdits);
  const { baseUrl, wanted, active, routeFailed, current, setReady } = useModelFileRead(
    folder,
    filename,
    readJson,
  );

  const save: SaveModelJson = async (field, value) => {
    const source = current?.value;
    if (!active || filename === null || source === null || source === undefined) return null;
    let edits;
    try {
      edits = await saveJsonEdits(baseUrl, folder, filename, (latest) =>
        applyModelJsonEdit({ original: source.original, edits: latest }, field, value),
      );
    } catch (cause) {
      return formatComfyFailure(cause);
    }
    setReady({ original: source.original, edits });
    return null;
  };

  if (!wanted) return { ...IDLE, save };
  if (routeFailed) return { ...IDLE, save };
  if (current === null) return { ...LOADING, save };
  return { status: current.status, source: current.value, error: current.error, save };
}
