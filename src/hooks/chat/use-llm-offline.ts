import { useEffect, useLayoutEffect } from 'react';

import { useLlmTarget } from '@/hooks/chat/use-llm-target';
import { useLlmConnectDialogStore } from '@/store/use-llm-connect-dialog-store';
import { useLlmProfilesStore, wasAutoChecked } from '@/store/use-llm-profiles-store';

interface LlmConnectPrompt {
  readonly requested: boolean;
  readonly onClose: () => void;
}

export function useLlmConnectPrompt(): LlmConnectPrompt {
  const offline = useOffline();
  const requested = useLlmConnectDialogStore((state) => state.requested);
  const dismissed = useLlmConnectDialogStore((state) => state.dismissed);
  useEffect(() => {
    if (offline && !dismissed) useLlmConnectDialogStore.getState().open();
  }, [offline, dismissed]);
  const onClose = (): void => useLlmConnectDialogStore.getState().close();
  return { requested, onClose };
}

function useOffline(): boolean {
  const { profileId } = useLlmTarget();
  const offline = useLlmProfilesStore((state) => {
    const profile = state.profiles.find((item) => item.id === profileId);
    if (profile === undefined || profile.baseUrl.trim().length === 0) return true;
    const check = state.checks[profile.id];
    if (check?.kind === 'ok' || check?.kind === 'checking') return false;
    return check !== undefined || wasAutoChecked(profile.id);
  });
  useLayoutEffect(() => {
    if (profileId !== null) useLlmProfilesStore.getState().autoCheck(profileId);
  }, [profileId]);
  return offline;
}
