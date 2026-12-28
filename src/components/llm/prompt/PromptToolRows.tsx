import type { PromptRow } from '@/chat/prompt-rows';
import { AuxToolsCard } from '@/components/llm/prompt/AuxToolsCard';
import type { RowSwitch } from '@/components/llm/prompt/row-switch';
import { ToolsPromptCard } from '@/components/llm/prompt/ToolsPromptCard';
import type { AuxFeature } from '@/components/llm/side-panel/aux-tools';
import type { ActiveWorkflowTool } from '@/store/use-workflow-tools-store';

export interface PromptToolRowsProps {
  readonly workflows: readonly ActiveWorkflowTool[] | null;
  readonly workflowTokens: number;
  readonly eachWorkflowTokens: ReadonlyMap<string, number>;
  readonly workflowOpen: boolean;
  readonly onWorkflowToggle: () => void;
  readonly aux: readonly AuxFeature[];
  readonly auxOpen: boolean;
  readonly onAuxToggle: () => void;
  readonly rowSwitchOf?: ((row: PromptRow) => RowSwitch) | undefined;
  readonly workflowSwitchOf?: ((toolName: string) => RowSwitch) | undefined;
  readonly workflowGuide: string;
  readonly onWorkflowGuideChange: (text: string) => void;
}

export function PromptToolRows({
  workflows,
  workflowTokens,
  eachWorkflowTokens,
  workflowOpen,
  onWorkflowToggle,
  aux,
  auxOpen,
  onAuxToggle,
  rowSwitchOf,
  workflowSwitchOf,
  workflowGuide,
  onWorkflowGuideChange,
}: PromptToolRowsProps): React.ReactElement {
  return (
    <>
      {workflows === null ? null : (
        <ToolsPromptCard
          tools={workflows}
          tokens={workflowTokens}
          toolTokens={eachWorkflowTokens}
          open={workflowOpen}
          onToggle={onWorkflowToggle}
          rowSwitch={rowSwitchOf?.('workflows')}
          workflowSwitchOf={workflowSwitchOf}
          guide={workflowGuide}
          onGuideChange={onWorkflowGuideChange}
        />
      )}
      {aux.length === 0 ? null : (
        <AuxToolsCard
          features={aux}
          open={auxOpen}
          onToggle={onAuxToggle}
          rowSwitchOf={rowSwitchOf}
        />
      )}
    </>
  );
}
