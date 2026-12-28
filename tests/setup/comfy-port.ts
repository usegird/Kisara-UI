import { beforeEach } from 'vitest';

import { installAnnouncementPort } from '@/store/ports/announcement-port';
import { installComfyPort } from '@/store/ports/comfy-port';
import { setComfyReachability } from '@/store/ports/network-consent';
import { TERMS_REVISION, useTermsStore } from '@/store/use-terms-store';

beforeEach(async () => {
  const { createHttpPort } = await import('@/comfy/http-port');
  installComfyPort(createHttpPort());
  installAnnouncementPort({ list: () => Promise.resolve([]) });
  setComfyReachability({ reachable: () => true, onUnreachable: () => undefined });
  useTermsStore.setState({
    accepted: { revision: TERMS_REVISION, acceptedAt: '2026-01-01T09:01:00.000Z' },
    cloud: { acceptedAt: '2026-01-01T09:01:00.000Z' },
  });
});
