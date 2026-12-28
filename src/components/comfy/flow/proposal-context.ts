import { createContext } from 'react';

import type { ProposalFace } from '@/store/kit/proposal-face';

export const ProposalFaceContext = createContext<ProposalFace | null>(null);
