import { cva } from 'class-variance-authority';
import { Info } from 'lucide-react';
import { useState } from 'react';

import { ChoiceToolSettingsCard } from '@/components/llm/choice/ChoiceToolSettingsCard';
import { DiceToolSettingsCard } from '@/components/llm/choice/DiceToolSettingsCard';
import { SemanticCard } from '@/components/llm/dictionary/SemanticCard';
import { PromptEditSettingsCard } from '@/components/llm/edit-call/PromptEditSettingsCard';
import { ExpressionCard } from '@/components/llm/expression/ExpressionCard';
import { CARD_BODY } from '@/components/llm/side-panel/extension-card';
import { WebSearchSettings } from '@/components/llm/side-panel/WebSearchSettings';
import { WorkflowToolDialog } from '@/components/shared/WorkflowToolDialog';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { SMALL_ICON_BUTTON } from '@/components/ui/small-button';
import { useComfyTarget } from '@/hooks/comfy/use-comfy-target';
import { t, type MessageKey } from '@/i18n';
import { useDefinitionsStore } from '@/store/use-definitions-store';
import { useSettingsStore } from '@/store/use-settings-store';
import { useTabsStore } from '@/store/use-tabs-store';
import { useTermsStore } from '@/store/use-terms-store';
import {
  activeWorkflowTools,
  listToolTabs,
  useWorkflowToolsStore,
  type LoadedWorkflowTool,
  type ToolTab,
  type WorkflowToolProblem,
} from '@/store/use-workflow-tools-store';

const TOOL_LIST = 'flex max-h-44 flex-col gap-1 overflow-y-auto';

const rowStatusText = cva('', {
  variants: { usable: { true: 'text-muted-foreground', false: 'text-destructive' } },
});

const PROBLEM_TEXT: Readonly<Record<WorkflowToolProblem, MessageKey>> = {
  'bad-name': 'llm.extension.problem.badName',
  'no-definitions': 'llm.extension.problem.noDefinitions',
};

export function ChatExtensionPanel(): React.ReactElement {
  return (
    <div className="flex flex-col gap-3 p-2">
      <ComfyToolsCard />
      <ChoiceToolSettingsCard />
      <PromptEditSettingsCard />
      <DiceToolSettingsCard />
      <SemanticCard />
      <ExpressionCard />
      <WebSearchSettings />
    </div>
  );
}

function ComfyToolsCard(): React.ReactElement {
  const enabled = useSettingsStore((state) => state.chatComfyTools);
  const skipConfirm = useSettingsStore((state) => state.chatComfyToolsSkipConfirm);
  const baseUrl = useComfyTarget();
  const entries = useWorkflowToolsStore((state) => state.entries);
  const openTabs = useTabsStore((state) => state.tabs);
  const snapshots = useTabsStore((state) => state.snapshots);
  const activeId = useTabsStore((state) => state.activeId);
  const [askingBypass, setAskingBypass] = useState(false);
  const [viewing, setViewing] = useState<string | null>(null);
  const tabs = listToolTabs(baseUrl, { tabs: openTabs, snapshots, activeId });
  const active = new Set(activeWorkflowTools(entries).map((item) => item.tabId));

  return (
    <section className="flex flex-col gap-2 rounded-md border p-2" aria-labelledby="comfy-tools">
      <label className="flex items-center gap-1.5 text-sm font-medium">
        <input
          type="checkbox"
          checked={enabled}
          onChange={(event) => useSettingsStore.getState().setChatComfyTools(event.target.checked)}
        />
        <span id="comfy-tools">{t('llm.extension.comfy.title')}</span>
      </label>
      <div className={CARD_BODY}>
        <p className="text-muted-foreground text-2xs">{t('llm.extension.comfy.hint')}</p>
        <label className="flex items-center gap-1.5 text-xs">
          <input
            type="checkbox"
            checked={skipConfirm}
            onChange={(event) => {
              if (event.target.checked) setAskingBypass(true);
              else useSettingsStore.getState().setChatComfyToolsSkipConfirm(false);
            }}
          />
          {t('llm.extension.comfy.skipConfirm')}
        </label>
        <p id="comfy-tools-list" className="text-xs">
          {t('llm.extension.comfy.listTitle')}
        </p>
        <ul className={TOOL_LIST} aria-labelledby="comfy-tools-list">
          {tabs.length === 0 ? (
            <li className="text-muted-foreground text-xs">{t('llm.extension.comfy.empty')}</li>
          ) : null}
          {tabs.map((tab) => (
            <ToolRow
              key={tab.tabId}
              tab={tab}
              status={rowStatus(
                tab,
                entries.find((entry) => entry.tabId === tab.tabId),
                active.has(tab.tabId),
              )}
              onView={() => setViewing(tab.tabId)}
            />
          ))}
        </ul>
      </div>
      <ConfirmDialog
        open={askingBypass}
        title={t('llm.extension.comfy.bypassTitle')}
        description={t('llm.extension.comfy.bypassNotice')}
        confirmLabel={t('llm.extension.comfy.bypassConfirm')}
        onConfirm={() => {
          useTermsStore.getState().acceptBypass();
          useSettingsStore.getState().setChatComfyToolsSkipConfirm(true);
          setAskingBypass(false);
        }}
        onCancel={() => setAskingBypass(false)}
      />
      {viewing === null ? null : (
        <ToolDetail
          tab={tabs.find((tab) => tab.tabId === viewing)}
          onClose={() => setViewing(null)}
        />
      )}
    </section>
  );
}

interface RowStatus {
  readonly text: string;
  readonly usable: boolean;
}

function rowStatus(
  tab: ToolTab,
  entry: LoadedWorkflowTool | undefined,
  active: boolean,
): RowStatus {
  if (entry === undefined) return { text: t(PROBLEM_TEXT['no-definitions']), usable: false };
  if (entry.kind === 'problem') return { text: t(PROBLEM_TEXT[entry.problem]), usable: false };
  if (!active) return { text: t('llm.extension.problem.duplicate'), usable: false };
  return { text: tab.tool.name, usable: true };
}

function ToolRow({
  tab,
  status,
  onView,
}: {
  readonly tab: ToolTab;
  readonly status: RowStatus;
  readonly onView: () => void;
}): React.ReactElement {
  return (
    <li className="flex items-start gap-1 text-xs">
      <div className="min-w-0 flex-1">
        <p className="truncate" title={tab.path ?? undefined}>
          {tab.name}
        </p>
        <p className={rowStatusText({ usable: status.usable })}>{status.text}</p>
      </div>
      <button
        type="button"
        className={SMALL_ICON_BUTTON}
        aria-label={t('llm.extension.comfy.view', { name: tab.name })}
        title={t('llm.extension.comfy.view', { name: tab.name })}
        onClick={onView}
      >
        <Info className="size-3.5" aria-hidden />
      </button>
    </li>
  );
}

function ToolDetail({
  tab,
  onClose,
}: {
  readonly tab: ToolTab | undefined;
  readonly onClose: () => void;
}): React.ReactElement | null {
  const definitions = useDefinitionsStore((state) => state.definitions);
  const workflow = tab === undefined ? null : useTabsStore.getState().readTab(tab.tabId)?.workflow;
  if (tab === undefined || !workflow) return null;
  return (
    <WorkflowToolDialog
      open
      embeddable={false}
      onClose={onClose}
      workflow={workflow}
      definitions={definitions}
      workflowName={tab.name}
      place={{ tabName: tab.name, tabId: tab.tabId, path: tab.path }}
    />
  );
}
