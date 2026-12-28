import { useComfySocket } from '@/hooks/comfy/use-comfy-socket';
import { useQueueWatch } from '@/hooks/run/use-queue-watch';
import { useRepeatRunDriver } from '@/hooks/run/use-repeat-run';
import { useRunHistoryLoad } from '@/hooks/run/use-run-history-load';
import { useComfyTargetsStore } from '@/store/use-comfy-targets-store';
import { useConnectionStore } from '@/store/use-connection-store';
import { useSettingsStore } from '@/store/use-settings-store';

export function ComfyBackground(): React.ReactNode {
  const urls = useComfyTargetsStore((state) => state.urls);
  return urls.map((url) => <ComfyTargetBackground key={url} baseUrl={url} />);
}

function ComfyTargetBackground({ baseUrl }: { readonly baseUrl: string }): null {
  const clientId = useSettingsStore((state) => state.clientId);
  const connected = useConnectionStore.useOf(baseUrl, (state) => state.status === 'connected');
  useComfySocket(baseUrl, clientId, connected && clientId.length > 0);
  useQueueWatch(baseUrl);
  useRunHistoryLoad(baseUrl);
  useRepeatRunDriver(baseUrl);
  return null;
}
