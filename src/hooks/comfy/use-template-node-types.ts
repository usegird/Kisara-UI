import { useEffect, useState } from 'react';

import { nodeTypesOf } from '@/graph/builtin-workflows';
import { parseWorkflow } from '@/graph/normalize';
import type { WorkflowTemplate } from '@/graph/template-filter';
import { comfyPort } from '@/store/ports/comfy-port';

const FETCH_DELAY_MS = 250;

export type TemplateNodeTypes =
  | { readonly status: 'loading' }
  | { readonly status: 'ready'; readonly types: readonly string[] }
  | { readonly status: 'error' };

export function useTemplateNodeTypes(
  baseUrl: string,
  template: WorkflowTemplate | null,
): TemplateNodeTypes | null {
  const [found, setFound] = useState<ReadonlyMap<string, readonly string[] | null>>(
    () => new Map(),
  );
  const name = template === null || template.builtin === true ? null : template.name;
  const key = name === null ? null : `${baseUrl}\n${name}`;
  const known = key !== null && found.has(key);

  useEffect(() => {
    if (name === null || key === null || known) return;
    const controller = new AbortController();
    const remember = (types: readonly string[] | null): void => {
      if (!controller.signal.aborted) setFound((prev) => new Map(prev).set(key, types));
    };
    const timer = setTimeout(() => {
      void fetchNodeTypes(baseUrl, name, controller.signal).then(remember);
    }, FETCH_DELAY_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [baseUrl, name, key, known]);

  if (key === null) return null;
  const types = found.get(key);
  if (types === undefined) return { status: 'loading' };
  return types === null ? { status: 'error' } : { status: 'ready', types };
}

async function fetchNodeTypes(
  baseUrl: string,
  name: string,
  signal: AbortSignal,
): Promise<readonly string[] | null> {
  try {
    const body = await comfyPort().workflows.fetchTemplate(baseUrl, name, { signal });
    return nodeTypesOf(parseWorkflow(body));
  } catch {
    return null;
  }
}
