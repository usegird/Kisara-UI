import { useState } from 'react';

import {
  commandCandidates,
  commandPrefixOf,
  completedCommand,
  type ChatCommand,
} from '@/chat/commands';

const ARROW_STEP: Readonly<Partial<Record<string, number>>> = { ArrowDown: 1, ArrowUp: -1 };

interface Cursor {
  readonly prefix: string;
  readonly index: number;
}

export interface CommandHintsState {
  readonly candidates: readonly ChatCommand[];
  readonly active: number;
  readonly onKeyDown: (event: React.KeyboardEvent) => boolean;
}

export function useCommandHints(
  draft: string,
  commands: readonly ChatCommand[],
  fill: (text: string) => void,
): CommandHintsState {
  const [cursor, setCursor] = useState<Cursor | null>(null);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const prefix = commandPrefixOf(draft) ?? '';
  const candidates = dismissed === prefix ? [] : commandCandidates(draft, commands);
  const current = cursor?.prefix === prefix ? cursor : null;
  const active = Math.min(current?.index ?? 0, Math.max(candidates.length - 1, 0));

  const onKeyDown = (event: React.KeyboardEvent): boolean => {
    const chosen = candidates[active];
    if (chosen === undefined) return false;
    if (event.key === 'Escape') {
      setDismissed(prefix);
      event.preventDefault();
      return true;
    }
    const step = ARROW_STEP[event.key];
    if (step !== undefined) {
      const index = (active + step + candidates.length) % candidates.length;
      setCursor({ prefix, index });
      event.preventDefault();
      return true;
    }
    const moved = current !== null;
    if (event.key !== 'Tab' && !(event.key === 'Enter' && moved && !event.shiftKey)) return false;
    event.preventDefault();
    setCursor(null);
    fill(completedCommand(chosen));
    return true;
  };

  return { candidates, active, onKeyDown };
}
