import { useEffect, useState } from 'react';

import { useComfyTarget } from '@/hooks/comfy/use-comfy-target';
import { formatComfyFailure } from '@/queue/comfy-failure-text';
import { useModelNotesStore } from '@/store/use-model-notes-store';

export type ModelReadStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface ModelRead<T> {
  readonly status: ModelReadStatus;
  readonly value: T | null;
  readonly error: string | null;
}

type ReadModelFile<T> = (baseUrl: string, folder: string, filename: string) => Promise<T>;

export interface ModelFileRead<T> {
  readonly baseUrl: string;
  readonly wanted: boolean;
  readonly active: boolean;
  readonly routeFailed: boolean;
  readonly routeError: string | null;
  readonly current: ModelRead<T> | null;
  readonly setReady: (value: T) => void;
}

interface Result<T> {
  readonly key: string;
  readonly state: ModelRead<T>;
}

export function useModelFileRead<T>(
  folder: string,
  filename: string | null,
  read: ReadModelFile<T>,
): ModelFileRead<T> {
  const baseUrl = useComfyTarget();
  const route = useModelNotesStore((state) => (state.baseUrl === baseUrl ? state.status : 'idle'));
  const ensureRoute = useModelNotesStore((state) => state.ensure);
  const routeError = useModelNotesStore((state) => state.error);
  const [result, setResult] = useState<Result<T> | null>(null);

  const wanted = filename !== null && baseUrl.length > 0;
  const active = wanted && route === 'ready';
  const key = active ? [baseUrl, folder, filename].join(' ') : '';

  useEffect(() => {
    if (wanted) void ensureRoute(baseUrl);
  }, [wanted, baseUrl, ensureRoute]);

  useEffect(() => {
    if (!active || filename === null) return;

    let alive = true;
    read(baseUrl, folder, filename)
      .then((value) => {
        if (alive) setResult({ key, state: { status: 'ready', value, error: null } });
      })
      .catch((cause: unknown) => {
        if (!alive) return;
        const error = formatComfyFailure(cause);
        setResult({ key, state: { status: 'error', value: null, error } });
      });

    return () => {
      alive = false;
    };
  }, [active, key, baseUrl, folder, filename, read]);

  return {
    baseUrl,
    wanted,
    active,
    routeFailed: route === 'error',
    routeError,
    current: result?.key === key && active ? result.state : null,
    setReady: (value) => setResult({ key, state: { status: 'ready', value, error: null } }),
  };
}
