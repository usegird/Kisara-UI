import { selectReachable, useConnectionStore } from '@/store/use-connection-store';

export function useComfySrc(make: () => string | null): string | null {
  const reachable = useConnectionStore(selectReachable);
  return reachable ? make() : null;
}
