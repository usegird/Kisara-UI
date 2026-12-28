import { useState } from 'react';

import type { MessageHit } from '@/chat/search';
import { chatRow } from '@/components/llm/chat-list/chat-row-style';
import { chatNameOf, type ListedChat } from '@/components/llm/chat-list/listed-chat';
import { SubmitSearchField } from '@/components/ui/search-field';
import { t } from '@/i18n';
import { clearChatSearch, startChatSearch } from '@/store/chat/chat-search';
import { useChatSearchStore, type ChatSearchResult } from '@/store/use-chat-search-store';

const NOTE = 'text-muted-foreground px-2 py-1 text-xs';

export interface ChatSearchFieldProps {
  readonly chats: readonly ListedChat[];
}

export function ChatSearchField({ chats }: ChatSearchFieldProps): React.ReactElement {
  const draft = useChatSearchStore((state) => state.draft);
  const searched = useChatSearchStore(
    (state) => state.query !== '' && state.query === state.draft.trim(),
  );
  const start = (): void =>
    void startChatSearch(chats.map((item) => ({ id: item.id, title: chatNameOf(item) })));

  return (
    <SubmitSearchField
      label={t('llm.sidebar.search.label')}
      startLabel={t('llm.sidebar.search.start')}
      clearLabel={t('llm.sidebar.search.clear')}
      value={draft}
      onChange={useChatSearchStore.getState().setDraft}
      searched={searched}
      onSubmit={start}
      onClear={clearChatSearch}
    />
  );
}

export interface ChatSearchResultsProps {
  readonly chats: readonly ListedChat[];
  readonly activeChatId: string;
  readonly onOpen: (item: ListedChat, messageId: string | null) => void;
}

export function ChatSearchResults({
  chats,
  activeChatId,
  onOpen,
}: ChatSearchResultsProps): React.ReactElement {
  const results = useChatSearchStore((state) => state.results);
  const running = useChatSearchStore((state) => state.running);
  const failed = useChatSearchStore((state) => state.failed);
  const found = chats.flatMap((item) => {
    const result = results[item.id];
    return result === undefined ? [] : [{ item, result }];
  });

  return (
    <>
      <ul>
        {found.map(({ item, result }) => (
          <li key={item.id}>
            <ResultRow
              item={item}
              result={result}
              active={item.id === activeChatId}
              onOpen={(messageId) => onOpen(item, messageId)}
            />
          </li>
        ))}
      </ul>
      <div role="status">
        {running ? <p className={NOTE}>{t('llm.sidebar.search.running')}</p> : null}
        {!running && found.length === 0 ? (
          <p className={NOTE}>{t('llm.sidebar.search.none')}</p>
        ) : null}
        {failed > 0 ? (
          <p className={NOTE}>{t('llm.sidebar.search.failed', { count: failed })}</p>
        ) : null}
      </div>
    </>
  );
}

function ResultRow({
  item,
  result,
  active,
  onOpen,
}: {
  readonly item: ListedChat;
  readonly result: ChatSearchResult;
  readonly active: boolean;
  readonly onOpen: (messageId: string | null) => void;
}): React.ReactElement {
  const [expanded, setExpanded] = useState(false);
  const { count, hits } = result;
  const first = hits[0];
  const name = chatNameOf(item);
  return (
    <>
      <div className="flex items-start">
        <button
          type="button"
          className={`${chatRow({ active })} flex-col items-stretch gap-0`}
          aria-current={active ? 'page' : undefined}
          title={name}
          onClick={() => onOpen(first?.messageId ?? null)}
        >
          <span className="truncate">{name}</span>
          {first === undefined || expanded ? null : <Snippet hit={first} />}
        </button>
        {count > 1 ? (
          <button
            type="button"
            className="text-muted-foreground hover:text-foreground hover:bg-background min-h-6
              shrink-0 rounded px-1.5 text-xs"
            aria-expanded={expanded}
            aria-label={t('llm.sidebar.search.expand', { name, count })}
            title={t('llm.sidebar.search.expand', { name, count })}
            onClick={() => setExpanded(!expanded)}
          >
            {t('llm.sidebar.search.count', { count })}
          </button>
        ) : null}
      </div>
      {expanded ? (
        <ul className="border-border/60 mb-1 ml-3 border-l pl-1">
          {hits.map((hit) => (
            <li key={hit.messageId}>
              <button
                type="button"
                className={chatRow({ active: false })}
                onClick={() => onOpen(hit.messageId)}
              >
                <Snippet hit={hit} />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
}

function Snippet({ hit }: { readonly hit: MessageHit }): React.ReactElement {
  return (
    <span className="text-muted-foreground line-clamp-2 min-w-0 text-xs font-normal break-words">
      {hit.snippet.map((part, index) =>
        part.hit ? (
          <strong key={index} className="text-foreground font-semibold">
            {part.text}
          </strong>
        ) : (
          part.text
        ),
      )}
    </span>
  );
}
