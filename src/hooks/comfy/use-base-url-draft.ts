import { useState } from 'react';

import { useComfyTarget } from '@/hooks/comfy/use-comfy-target';

export function useBaseUrlDraft(): readonly [string, (value: string) => void] {
  const baseUrl = useComfyTarget();
  const [draft, setDraft] = useState(baseUrl);
  const [seen, setSeen] = useState(baseUrl);
  if (seen !== baseUrl) {
    setSeen(baseUrl);
    setDraft(baseUrl);
  }
  return [draft, setDraft];
}
