import type { CommandNote } from '@/chat/command-note';
import { MemoryNotes } from '@/components/llm/message/MemoryNotes';
import { t } from '@/i18n';
import { useChatStore } from '@/store/use-chat-store';
import { useChatSummaryStore } from '@/store/use-chat-summary-store';

const SEP = '\n';

export function CommandNotes({
  chatId,
  afterId,
}: {
  readonly chatId: string;
  readonly afterId: string | null;
}): React.ReactElement {
  const joined = useChatStore((state) =>
    (state.chats[chatId]?.commandNotes ?? [])
      .filter((note) => note.afterId === afterId)
      .flatMap((note) => formatCommandNote(note) ?? [])
      .join(SEP),
  );
  return (
    <>
      {joined.length === 0 ? null : (
        <p className="text-muted-foreground my-1 text-center text-xs whitespace-pre-line">
          {joined}
        </p>
      )}
      <MemoryNotes chatId={chatId} afterId={afterId} />
    </>
  );
}

function formatCommandNote(note: CommandNote): string | null {
  if (note.kind === 'remembered') return null;
  if (note.kind === 'cleared') return t('llm.command.note.cleared');
  if (note.kind === 'nothing-to-compact') return t('llm.command.note.nothing');
  if (note.kind === 'nothing-to-remember') return t('llm.command.note.nothingToRemember');
  return t('llm.command.note.compacted', { from: note.from, to: note.to });
}

export function SummaryRunningNote({
  chatId,
}: {
  readonly chatId: string;
}): React.ReactElement | null {
  const running = useChatSummaryStore((state) => state.states[chatId]?.kind === 'running');
  if (!running) return null;
  return (
    <p role="status" className="text-muted-foreground my-1 text-center text-xs">
      {t('llm.summary.running')}
    </p>
  );
}
