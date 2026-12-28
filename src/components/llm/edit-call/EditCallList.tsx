import { ROLL_DICE_TOOL } from '@/chat/dice-tool';
import {
  editProposalProblems,
  isEditToolName,
  parseDictionaryRead,
  parseEditProposal,
  READ_DICTIONARY_TOOL,
  START_CHAT_TOOL,
} from '@/chat/prompt-edit-parse';
import type { Candidate, EditCallRecord, EditCallState } from '@/chat/types';
import { DiceCallLine } from '@/components/llm/edit-call/DiceCallLine';
import {
  InvalidProposal,
  PendingProposal,
  ProposalCard,
} from '@/components/llm/edit-call/ProposalCard';
import { itemLabel } from '@/components/llm/prompt/prompt-text';
import { Button } from '@/components/ui/button';
import { t, type MessageKey } from '@/i18n';
import { guardPress } from '@/lib/press-guard';
import { canSend, useChatStore } from '@/store/use-chat-store';
import { editCallKey, editCallSkipsOf, useEditCallsStore } from '@/store/use-edit-calls-store';

const READ_STATE_TEXT: Readonly<Partial<Record<EditCallState, MessageKey>>> = {
  reading: 'llm.edit.reading',
  approved: 'llm.edit.approved',
  rejected: 'llm.edit.rejected',
};

export function EditCallList({
  chatId,
  messageId,
  candidate,
  last,
}: {
  readonly chatId: string;
  readonly messageId: string;
  readonly candidate: Candidate | undefined;
  readonly last: boolean;
}): React.ReactElement | null {
  const calls = candidate?.editCalls ?? [];
  const receiving =
    candidate?.end.kind === 'streaming'
      ? (candidate.toolCalls ?? []).filter((call) => isEditToolName(call.name))
      : [];
  if (candidate === undefined || (calls.length === 0 && receiving.length === 0)) return null;
  return (
    <div className="flex w-full flex-col gap-2">
      {calls.map((call) => (
        <EditCallCard
          key={call.id}
          chatId={chatId}
          messageId={messageId}
          candidate={candidate}
          call={call}
          last={last}
        />
      ))}
      {receiving.map((_, index) => (
        <PendingProposal key={`receiving-${String(index)}`} />
      ))}
    </div>
  );
}

function EditCallCard({
  chatId,
  messageId,
  candidate,
  call,
  last,
}: {
  readonly chatId: string;
  readonly messageId: string;
  readonly candidate: Candidate;
  readonly call: EditCallRecord;
  readonly last: boolean;
}): React.ReactElement | null {
  const chat = useChatStore((state) => state.chats[chatId]);
  const record = useEditCallsStore(
    (state) => state.records[editCallKey(chatId, messageId, call.id)],
  );
  if (call.name === ROLL_DICE_TOOL) {
    return call.at === undefined ? <DiceCallLine call={call} /> : null;
  }
  if (call.name === READ_DICTIONARY_TOOL) {
    return <ReadCallCard chatId={chatId} messageId={messageId} call={call} last={last} />;
  }
  if (call.name === START_CHAT_TOOL) return null;
  const proposal = parseEditProposal(call.name, call.arguments);
  if (proposal === null || chat === undefined) return <InvalidProposal raw={call.arguments} />;
  const store = useEditCallsStore.getState();
  const itemName = (index: number | null, find: string | null): string => {
    const itemId = candidate.sentItems?.find((item) => item.index === index)?.itemId;
    const item = chat.prompt.items.find((entry) => entry.id === itemId);
    if (item !== undefined) return itemLabel(item);
    return index === null ? (find ?? '') : String(index);
  };
  return (
    <ProposalCard
      proposal={proposal}
      state={call.state}
      itemName={itemName}
      skips={call.state === 'pending' ? editCallSkipsOf(chat, candidate, proposal) : record?.skips}
      replaced={record?.replaced}
      steps={record?.steps}
      latest={last}
      dropped={editProposalProblems(call.name, call.arguments).length}
      onRevert={record === undefined ? null : () => store.revert(chatId, messageId, call.id)}
    />
  );
}

function ReadCallCard({
  chatId,
  messageId,
  call,
  last,
}: {
  readonly chatId: string;
  readonly messageId: string;
  readonly call: EditCallRecord;
  readonly last: boolean;
}): React.ReactElement {
  const sendable = useChatStore((state) => canSend(state.chats[chatId]));
  const read = parseDictionaryRead(call.arguments);
  if (read === null) return <InvalidProposal raw={call.arguments} />;
  const stateText = READ_STATE_TEXT[call.state];
  const store = useChatStore.getState();
  return (
    <section className="bg-muted/40 flex flex-wrap items-center gap-2 rounded-md border p-2 text-xs">
      <span className="min-w-0 flex-1">{t('llm.edit.read', { name: read.dictionary })}</span>
      {stateText !== undefined ? (
        <span className="text-muted-foreground">{t(stateText)}</span>
      ) : (
        <>
          <Button
            size="xs"
            disabled={!last || !sendable}
            onClick={guardPress('edit-read', () => store.approveRead(chatId, messageId, call.id))}
          >
            {t('llm.edit.approve')}
          </Button>
        </>
      )}
    </section>
  );
}
