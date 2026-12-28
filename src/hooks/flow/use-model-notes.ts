import { useModelFileRead, type ModelReadStatus } from '@/hooks/flow/use-model-file-read';
import { formatComfyFailure } from '@/queue/comfy-failure-text';
import { useModelNotesStore } from '@/store/use-model-notes-store';

interface ModelNotesState {
  readonly status: ModelReadStatus;
  readonly text: string | null;
  readonly error: string | null;
}

type SaveModelNotes = (text: string) => Promise<string | null>;

export interface ModelNotes extends ModelNotesState {
  readonly save: SaveModelNotes;
}

const IDLE: ModelNotesState = { status: 'idle', text: null, error: null };
const LOADING: ModelNotesState = { status: 'loading', text: null, error: null };

export function useModelNotes(folder: string, filename: string | null): ModelNotes {
  const readNotes = useModelNotesStore((state) => state.read);
  const saveNotes = useModelNotesStore((state) => state.save);
  const { baseUrl, wanted, active, routeFailed, routeError, current, setReady } = useModelFileRead(
    folder,
    filename,
    readNotes,
  );

  const save: SaveModelNotes = async (text) => {
    if (!active || filename === null) return null;
    try {
      const shown = current?.status === 'ready' ? current.value : null;
      await saveNotes(baseUrl, folder, filename, { text, shown });
    } catch (cause) {
      return formatComfyFailure(cause);
    }
    setReady(text);
    return null;
  };

  if (!wanted) return { ...IDLE, save };
  if (routeFailed) return { status: 'error', text: null, error: routeError, save };
  if (current === null) return { ...LOADING, save };
  return { status: current.status, text: current.value, error: current.error, save };
}
