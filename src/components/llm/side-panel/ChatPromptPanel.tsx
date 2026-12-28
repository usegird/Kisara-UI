import { useRef, useState } from 'react';

import { PREFILL_ID, SUMMARY_ID, SYSTEM_PROMPT_ID } from '@/chat/assemble';
import {
  characterOf,
  chatLorebooks,
  sharedDictionaryIdsOf,
  type LoreLibrary,
} from '@/chat/chat-sources';
import { sameExceptStreamingText } from '@/chat/edit';
import { addPromptItem, removePromptItem } from '@/chat/prompt';
import { estimateChat, estimateTools } from '@/chat/tokens';
import type { PromptItem } from '@/chat/types';
import { ChoicesOpenButton } from '@/components/llm/choice/ChoicesOpenButton';
import { CardFieldsSection } from '@/components/llm/prompt/CardFieldsSection';
import { PresetUnitRow } from '@/components/llm/prompt/PresetUnitRow';
import {
  PREFILL_KEY,
  PromptItemList,
  type ItemSummary,
} from '@/components/llm/prompt/PromptItemList';
import { PromptToolRows } from '@/components/llm/prompt/PromptToolRows';
import { SUMMARY_KEY } from '@/components/llm/prompt/SummaryCard';
import { SystemPromptCard } from '@/components/llm/prompt/SystemPromptCard';
import { AUX_TOOLS_ID, auxFeaturesOf } from '@/components/llm/side-panel/aux-tools';
import {
  DraftTokens,
  LastActual,
  PromptTotal,
  SentPreview,
} from '@/components/llm/side-panel/ChatPromptParts';
import {
  characterViewOf,
  currentInputSummary,
  eachToolTokensOf,
  hasToolRows,
  isOverLimit,
  ownLoreOf,
  summaryOf,
  toolDefinitionsOf,
  toolRowsTokensOf,
  toolTokensOf,
  totalHoverOf,
  type HistoryInput,
} from '@/components/llm/side-panel/prompt-summary';
import {
  rowSwitchesOf,
  sentToolsOf,
  workflowSwitchesOf,
} from '@/components/llm/side-panel/row-switches';
import { useExpandRequest } from '@/components/llm/side-panel/use-expand-request';
import { useToolRows } from '@/components/llm/side-panel/use-tool-rows';
import { AvatarSettingButton } from '@/components/llm/workspace/AvatarControls';
import { useInputLimit } from '@/hooks/chat/use-input-limit';
import { usePromptHistory } from '@/hooks/chat/use-prompt-history';
import { useSemanticPreview } from '@/hooks/chat/use-semantic-preview';
import { useStableContent } from '@/hooks/ui/use-stable-content';
import { t } from '@/i18n';
import { newShortId } from '@/lib/id';
import { chatLoreOf, sourcesOf, useChatStore } from '@/store/use-chat-store';
import { useConnectionStore } from '@/store/use-connection-store';
import { useDictionariesStore } from '@/store/use-dictionaries-store';
import { useSettingsStore } from '@/store/use-settings-store';

const TOOLS_ID = ':tools';

const FIXED_ROWS = [SYSTEM_PROMPT_ID, TOOLS_ID, AUX_TOOLS_ID, SUMMARY_KEY, PREFILL_KEY];

const LINK = 'text-muted-foreground hover:text-foreground underline underline-offset-2';

export function ChatPromptPanel({
  chatId,
}: {
  readonly chatId: string;
}): React.ReactElement | null {
  const chat = useStableContent(
    useChatStore((state) => state.chats[chatId]),
    sameExceptStreamingText,
  );
  const dictionaries = useDictionariesStore((state) => state.dictionaries);
  const textEmpty = useChatStore((state) => (state.drafts[chatId] ?? '').trim().length === 0);
  const attached = useChatStore((state) => state.draftAttachments[chatId]);
  const draftEmpty = textEmpty && (attached ?? []).length === 0;
  const loreDraft = useChatStore((state) => state.loreDrafts[chatId] ?? '');
  const { context, maxTokens, limit } = useInputLimit();
  const squash = useSettingsStore((state) => state.squashSystemMessages);
  const systemPrompt = useSettingsStore((state) => state.llmSystemPrompt);
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const [naming, setNaming] = useState<string | null>(null);
  const undoHistory = usePromptHistory(chatId);
  const frame = useRef<HTMLDivElement>(null);
  const toggle = (id: string): void => {
    const next = new Set(open);
    if (!next.delete(id)) next.add(id);
    setOpen(next);
  };
  useExpandRequest(chatId, chat, setOpen);
  const semantic = useSemanticPreview(chatId);
  const { workflowsOn: toolsOn, rows: toolRows } = useToolRows(chat, dictionaries);
  const comfyConnected = useConnectionStore((state) => state.status === 'connected');
  if (chat === undefined) return null;

  const fields = characterOf(chat);
  const library: LoreLibrary = { dictionaries };
  const enabledIds = sharedDictionaryIdsOf(chat);
  const books = chatLorebooks(chat);
  const ownLore = ownLoreOf(chat, books);
  const view = characterViewOf(fields, books);
  const sources = {
    ...sourcesOf(chat, library, { semantic, draft: loreDraft }, context),
    squashSystem: squash,
    systemPrompt,
  };
  const { workflows: tools, expression: expressionTool, choice: choiceTools, web } = toolRows;
  const editTools = toolRows.edit;
  const rowSwitchOf = rowSwitchesOf(chatId, chat.prompt, comfyConnected);
  const sent = sentToolsOf(chat.prompt, toolRows, comfyConnected);
  const estimate = estimateChat(chat, chat.prompt, sources, {
    limit,
    tools: estimateTools(
      toolDefinitionsOf(
        sent.workflows,
        sent.expression,
        [...sent.choice, ...sent.dice, ...sent.edit],
        sent.web,
      ),
    ),
  });
  const lore: HistoryInput = {
    own: ownLore,
    dictionaries,
    enabledIds,
    result: chatLoreOf(chat, library, context, { semantic, draft: loreDraft }),
    ratio: estimate.ratio,
    historyCount: estimate.kept + 1,
    counts: { kept: estimate.kept, dropped: estimate.drop },
  };
  const tokens = new Map<string, React.ReactNode>(estimate.items);
  const input = chat.prompt.items.find((item) => item.marker === 'currentInput');
  if (input !== undefined && !draftEmpty) {
    tokens.set(input.id, <DraftTokens chatId={chatId} />);
  }
  const workflowSwitchOf = workflowSwitchesOf(chatId, chat.prompt);
  const toolTokens = toolTokensOf(
    tools.filter((item) => workflowSwitchOf(item.tool.name).on),
    estimate.ratio,
  );
  const eachToolTokens = eachToolTokensOf(tools, estimate.ratio);
  const aux = auxFeaturesOf(
    {
      expression: expressionTool,
      choice: choiceTools,
      dice: toolRows.dice,
      edit: editTools,
      web,
    },
    estimate.ratio,
  );
  const totalWithoutDraft = estimate.total + toolRowsTokensOf(sent, estimate.ratio);
  const history = chat.prompt.items.find((item) => item.marker === 'chatHistory');
  if (history !== undefined) tokens.set(history.id, estimate.history);
  const lastOver = isOverLimit(estimate.lastActual, limit);

  const onExpandAllClick = (): void =>
    setOpen(new Set([...FIXED_ROWS, ...chat.prompt.items.map((item) => item.id)]));
  const onCollapseAllClick = (): void => setOpen(new Set());
  const onSystemPromptToggle = (): void => toggle(SYSTEM_PROMPT_ID);
  const onToolsToggle = (): void => toggle(TOOLS_ID);
  const summaryFor = (item: PromptItem): ItemSummary =>
    item.marker === 'currentInput'
      ? currentInputSummary(attached ?? [], draftEmpty)
      : summaryOf(chat, item, view, lore);
  const onRemoveItem = (id: string): void => {
    undoHistory.record();
    useChatStore.getState().updatePrompt(chatId, (prompt) => removePromptItem(prompt, id));
    frame.current?.focus();
  };
  const onNamed = (): void => setNaming(null);
  const onAddItem = (): void => {
    undoHistory.record();
    const id = `item-${newShortId()}`;
    const name = t('llm.prompt.newItem');
    useChatStore
      .getState()
      .updatePrompt(chatId, (prompt) => addPromptItem(prompt, id, 'before', name));
    setOpen(new Set(open).add(id));
    setNaming(id);
  };

  return (
    <div
      ref={frame}
      tabIndex={-1}
      className="flex flex-col gap-3 text-xs outline-none"
      onKeyDown={undoHistory.onKeyDown}
    >
      <div className="flex flex-col gap-1">
        <div className="pt-1">
          <PresetUnitRow chatId={chatId} chat={chat} />
        </div>

        <div className="flex items-center justify-between gap-2 px-1 py-1 text-xs">
          <h3 className="font-medium">{t('llm.prompt.composition.title')}</h3>
          <div className="text-muted-foreground flex gap-1">
            <button type="button" className={LINK} onClick={onExpandAllClick}>
              {t('llm.prompt.composition.expandAll')}
            </button>
            <span aria-hidden>/</span>
            <button type="button" className={LINK} onClick={onCollapseAllClick}>
              {t('llm.prompt.composition.collapseAll')}
            </button>
          </div>
        </div>

        <SystemPromptCard
          tokens={estimate.items.get(SYSTEM_PROMPT_ID)}
          open={open.has(SYSTEM_PROMPT_ID)}
          onToggle={onSystemPromptToggle}
          rowSwitch={rowSwitchOf('systemPrompt')}
        />

        <PromptItemList
          tools={
            hasToolRows(toolsOn, aux) ? (
              <PromptToolRows
                workflows={toolsOn ? tools : null}
                workflowTokens={toolTokens}
                eachWorkflowTokens={eachToolTokens}
                workflowOpen={open.has(TOOLS_ID)}
                onWorkflowToggle={onToolsToggle}
                aux={aux}
                auxOpen={open.has(AUX_TOOLS_ID)}
                onAuxToggle={() => toggle(AUX_TOOLS_ID)}
                rowSwitchOf={rowSwitchOf}
                workflowSwitchOf={workflowSwitchOf}
                workflowGuide={chat.prompt.workflowGuide ?? ''}
                onWorkflowGuideChange={(text) =>
                  useChatStore.getState().updatePrompt(chatId, (prompt) => ({
                    ...prompt,
                    workflowGuide: text.length > 0 ? text : undefined,
                  }))
                }
              />
            ) : undefined
          }
          chatId={chatId}
          composition={chat.prompt}
          tokens={tokens}
          prefillTokens={estimate.items.get(PREFILL_ID)}
          sessionSummary={{
            count: estimate.summarized,
            tokens: estimate.items.get(SUMMARY_ID),
            rowSwitch: rowSwitchOf('summary'),
          }}
          summary={summaryFor}
          open={open}
          onToggle={toggle}
          onRemove={onRemoveItem}
          naming={naming}
          onNamed={onNamed}
          onAdd={onAddItem}
          preview={
            <div className="flex flex-col gap-1">
              <SentPreview chatId={chatId} library={library} semantic={semantic} />
              <div className="flex items-end justify-between gap-2">
                <div className="-mb-1 flex items-center -space-x-1.5">
                  <ChoicesOpenButton chatId={chatId} />
                  <AvatarSettingButton chatId={chatId} />
                </div>
                <p className="text-muted-foreground flex flex-col items-end px-1 tabular-nums">
                  <LastActual count={estimate.lastActual} over={lastOver} />
                  <PromptTotal
                    chatId={chatId}
                    base={totalWithoutDraft}
                    limit={context === null ? null : limit}
                    hover={totalHoverOf(context, maxTokens)}
                  />
                </p>
              </div>
              <CardFieldsSection chatId={chatId} />
            </div>
          }
        />
      </div>
    </div>
  );
}
