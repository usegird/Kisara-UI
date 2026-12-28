import { ComfyTargetContext } from '@/hooks/comfy/use-comfy-target';
import { selectActiveComfyUrl, useTabsStore } from '@/store/use-tabs-store';

export interface ComfyTargetScopeProps {
  readonly children: React.ReactNode;
}

export function ComfyTargetScope({ children }: ComfyTargetScopeProps): React.ReactElement {
  const url = useTabsStore(selectActiveComfyUrl);
  return <ComfyTargetContext value={url}>{children}</ComfyTargetContext>;
}
