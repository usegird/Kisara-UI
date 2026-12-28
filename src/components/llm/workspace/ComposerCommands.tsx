import { cva } from 'class-variance-authority';

import { completedCommand, type ChatCommand } from '@/chat/commands';
import { t, type MessageKey } from '@/i18n';

const HELP: Readonly<Record<ChatCommand, MessageKey>> = {
  compact: 'llm.command.help.compact',
  remember: 'llm.command.help.remember',
  purge: 'llm.command.help.purge',
  clear: 'llm.command.help.clear',
};

const hint = cva('flex w-full items-baseline gap-2 rounded-sm px-2 py-1 text-left', {
  variants: { active: { true: 'bg-muted', false: 'hover:bg-muted' } },
});

export function CommandHints({
  candidates,
  active,
  onPick,
}: {
  readonly candidates: readonly ChatCommand[];
  readonly active: number;
  readonly onPick: (text: string) => void;
}): React.ReactElement | null {
  const chosen = candidates[active];
  if (chosen === undefined) return null;
  return (
    <div className="absolute inset-x-4 bottom-full z-30 mb-1">
      <ul
        className="bg-background flex flex-col rounded-md border p-1 text-xs shadow-md"
        aria-label={t('llm.command.hints')}
      >
        {candidates.map((command, index) => (
          <li key={command}>
            <button
              type="button"
              className={hint({ active: index === active })}
              aria-current={index === active ? 'true' : undefined}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => onPick(completedCommand(command))}
            >
              <code className="shrink-0 font-mono">/{command}</code>
              <span className="text-muted-foreground min-w-0">{t(HELP[command])}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="sr-only" aria-live="polite">
        {t('llm.command.activeHint', { command: `/${chosen}`, help: t(HELP[chosen]) })}
      </p>
    </div>
  );
}
