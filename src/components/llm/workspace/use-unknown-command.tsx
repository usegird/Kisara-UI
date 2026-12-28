import { useState } from 'react';

import { unknownCommandOf, type ChatCommand } from '@/chat/commands';
import { t } from '@/i18n';

export function useUnknownCommand(
  draft: string,
  commands: readonly ChatCommand[],
): {
  readonly request: () => boolean;
  readonly notice: React.ReactNode;
} {
  const [rejected, setRejected] = useState<string | null>(null);
  const request = (): boolean => {
    if (unknownCommandOf(draft, commands) === null) return false;
    setRejected(draft);
    return true;
  };
  const name = rejected === draft ? unknownCommandOf(draft, commands) : null;
  const notice =
    name === null ? null : (
      <p role="alert" className="text-destructive absolute inset-x-4 bottom-full mb-1 text-xs">
        {t('llm.command.unknown', { command: `/${name}` })}
      </p>
    );
  return { request, notice };
}
