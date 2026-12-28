import { useEffect } from 'react';

import type { NodeView } from '@/graph/rows';
import { useComfyTarget } from '@/hooks/comfy/use-comfy-target';
import { useDefinitionsStore } from '@/store/use-definitions-store';

function pendingClasses(views: readonly NodeView[]): string[] {
  const names = new Set<string>();

  for (const view of views) {
    for (const row of view.rows) {
      if (row.type !== 'COMBO' || row.options !== null || row.target === null) continue;
      if (row.optionsUnlisted) continue;

      names.add(row.target.kind === 'node' ? row.target.classType : row.target.innerClassType);
    }
  }
  return [...names].sort();
}

export function useComboOptions(views: readonly NodeView[]): void {
  const baseUrl = useComfyTarget();
  const ensureOptions = useDefinitionsStore((state) => state.ensureOptions);

  const pending = pendingClasses(views).join('\u0000');

  useEffect(() => {
    if (baseUrl.length === 0 || pending.length === 0) return;

    for (const className of pending.split('\u0000')) {
      void ensureOptions(baseUrl, className);
    }
  }, [pending, baseUrl, ensureOptions]);
}
