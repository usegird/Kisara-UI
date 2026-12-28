import { createContext, use } from 'react';

export const ComfyTargetContext = createContext('');

export function useComfyTarget(): string {
  return use(ComfyTargetContext);
}
