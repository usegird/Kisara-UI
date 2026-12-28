import { createContext } from 'react';

export interface FlowLook {
  readonly compact: boolean;
}

const DEFAULT_FLOW_LOOK: FlowLook = { compact: false };

export const FlowLookContext = createContext<FlowLook>(DEFAULT_FLOW_LOOK);
