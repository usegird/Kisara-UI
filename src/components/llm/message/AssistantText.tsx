import { Fragment } from 'react';

import type { DiceBodyPart } from '@/chat/dice-roll';
import { splitComments } from '@/chat/macros';
import type { ToolRound } from '@/chat/round-types';
import type { Candidate } from '@/chat/types';
import { DiceCallLine } from '@/components/llm/edit-call/DiceCallLine';
import { RoundCard } from '@/components/llm/message/RoundCard';
import { MarkdownText } from '@/components/shared/MarkdownText';
import { t } from '@/i18n';

export interface AssistantTextProps {
  readonly candidate: Candidate | undefined;
  readonly content: string;
  readonly diceParts: readonly DiceBodyPart[] | null;
  readonly show: (text: string) => string;
  readonly streaming: boolean;
}

export function AssistantText({
  candidate,
  content,
  diceParts,
  show,
  streaming,
}: AssistantTextProps): React.ReactElement {
  const rounds = candidate?.rounds;
  if (rounds !== undefined && rounds.length > 0) {
    return (
      <RoundedText
        raw={candidate?.content ?? ''}
        rounds={rounds}
        show={show}
        streaming={streaming}
      />
    );
  }
  return diceParts === null ? (
    <CommentedText text={content} streaming={streaming} />
  ) : (
    <DicedText parts={diceParts} streaming={streaming} />
  );
}

function CommentedText({
  text,
  streaming,
}: {
  readonly text: string;
  readonly streaming: boolean;
}): React.ReactElement {
  const segments = splitComments(text, streaming);
  if (segments.every((segment) => segment.kind === 'text')) return <MarkdownText text={text} />;
  return (
    <div className="flex flex-col gap-2">
      {segments.map((segment) =>
        segment.kind === 'text' ? (
          <MarkdownText key={segment.start} text={segment.text} />
        ) : (
          <details key={segment.start} className="text-muted-foreground max-w-full text-xs">
            <summary className="cursor-pointer select-none">{t('llm.chat.comment')}</summary>
            <p className="mt-1 border-l-2 pl-2 whitespace-pre-wrap">{segment.text}</p>
          </details>
        ),
      )}
    </div>
  );
}

function DicedText({
  parts,
  streaming,
}: {
  readonly parts: readonly DiceBodyPart[];
  readonly streaming: boolean;
}): React.ReactElement {
  return (
    <div className="flex flex-col gap-2">
      {parts.map((part) =>
        part.kind === 'text' ? (
          <CommentedText
            key={`text-${String(part.start)}`}
            text={part.text}
            streaming={streaming}
          />
        ) : (
          <DiceCallLine key={`dice-${part.call.id}`} call={part.call} />
        ),
      )}
    </div>
  );
}

function RoundedText({
  raw,
  rounds,
  show,
  streaming,
}: {
  readonly raw: string;
  readonly rounds: readonly ToolRound[];
  readonly show: (text: string) => string;
  readonly streaming: boolean;
}): React.ReactElement {
  const rest = show(raw.slice(rounds.at(-1)?.contentTo ?? 0));
  return (
    <div className="flex flex-col gap-2">
      {rounds.map((round, at) => {
        const text = show(raw.slice(rounds[at - 1]?.contentTo ?? 0, round.contentTo));
        return (
          <Fragment key={round.calls[0]?.id ?? `round-${String(at)}`}>
            {text.trim().length === 0 ? null : <CommentedText text={text} streaming={false} />}
            <RoundCard calls={round.calls} streaming={streaming} />
          </Fragment>
        );
      })}
      {rest.trim().length === 0 ? null : <CommentedText text={rest} streaming={streaming} />}
    </div>
  );
}
