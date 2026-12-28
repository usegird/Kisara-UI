import { DetailImageColumn } from '@/components/comfy/queue/DetailImageColumn';
import { DetailImageDivider } from '@/components/comfy/queue/DetailImageDivider';
import {
  ModelGroupsSection,
  OutputTextsSection,
  PromptsSection,
  SettingsSection,
} from '@/components/comfy/queue/task-detail-sections';
import { RunOutcome, TaskDetailHeader } from '@/components/comfy/queue/TaskDetailHeader';
import { TaskNotes } from '@/components/comfy/queue/TaskFailure';
import { TOUR_TASK_DETAIL } from '@/components/ui/tour-anchors';
import type { NodeDefinitionMap } from '@/graph/types';
import { useModelKindNames } from '@/hooks/run/use-model-kind-names';
import { useTaskResult, type TaskResult } from '@/hooks/run/use-task-result';
import { t } from '@/i18n';
import type { OutputFileRef, OutputText } from '@/port/files';
import type { PromptNode } from '@/port/run';
import type { NodeTiming } from '@/queue/execution-state';
import { mergeNodeRows } from '@/queue/node-rows';
import { mediaOf } from '@/queue/outputs';
import { type QueueTask } from '@/queue/queue-tasks';
import {
  extractSettings,
  extractTaskSummary,
  groupModels,
  nodeDurations,
} from '@/queue/task-detail';
import { nodeLabeler, type NodeLabeler } from '@/queue/task-failure';
import type { RunNote, SubmitFailure } from '@/queue/task-log';
import { comfyPort } from '@/store/ports/comfy-port';
import { useSettingsStore } from '@/store/use-settings-store';

const NO_NOTES: readonly RunNote[] = [];

export interface TaskDetailPanelProps {
  readonly task: QueueTask | null;
  readonly onMove: (direction: number) => void;
  readonly hasNewer: boolean;
  readonly hasOlder: boolean;
  readonly cached: unknown;
  readonly onDetail: (promptId: string, raw: unknown) => void;
  readonly rejection?: SubmitFailure | null | undefined;
  readonly labels?: Readonly<Record<string, string>> | undefined;
  readonly notes?: readonly RunNote[] | undefined;
  readonly baseUrl: string;
  readonly definitions: NodeDefinitionMap;
  readonly timings: readonly NodeTiming[];
  readonly liveSkipped: readonly string[];
  readonly workflowName: string | null;
  readonly onOpenViewer: (promptId: string) => void;
  readonly follow: boolean;
  readonly onFollowChange: (follow: boolean) => void;
  readonly onClose: () => void;
}

export function TaskDetailPanel({
  task,
  onMove,
  hasNewer,
  hasOlder,
  cached,
  onDetail,
  rejection = null,
  labels,
  notes = NO_NOTES,
  baseUrl,
  definitions,
  timings,
  liveSkipped,
  workflowName,
  onOpenViewer,
  follow,
  onFollowChange,
  onClose,
}: TaskDetailPanelProps): React.ReactElement {
  const current = useTaskResult(task, baseUrl, { cached, onDetail, rejected: rejection !== null });

  const label = nodeLabeler(labels);
  const kindNames = useModelKindNames();
  const error = current?.error ?? null;

  const promptNodes = promptNodesOf(current);
  const summary = extractTaskSummary(promptNodes, definitions);
  const models = groupModels(summary.models, kindNames);
  const settings = extractSettings(promptNodes, definitions);
  const producers = producersOf(current, promptNodes, label);
  const images = mediaOf(outputsOf(current, task)).map((file) => {
    const key = fileKeyOf(file);
    return { key, file, producer: producers.get(key) };
  });
  const rows = mergeNodeRows(settings, nodeDurations(timings), {
    nodes: promptNodes,
    skipped: skippedOf(current, liveSkipped),
  });

  const imageRatio = useSettingsStore((state) => state.taskDetailImageRatio);

  return (
    <div
      className="flex h-full min-h-0 flex-col"
      role="region"
      aria-label={t('queue.detail.title')}
      data-tour={TOUR_TASK_DETAIL}
      onKeyDown={(event) => {
        if (moveByKey(event.nativeEvent, onMove, onClose)) event.preventDefault();
      }}
    >
      <TaskDetailHeader
        task={task}
        workflowName={workflowName}
        hasNewer={hasNewer}
        hasOlder={hasOlder}
        onMove={onMove}
        follow={follow}
        onFollowChange={onFollowChange}
        onOpenViewer={task && images.length > 0 ? () => onOpenViewer(task.promptId) : null}
        onClose={onClose}
      />

      <div className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 flex-col gap-3 overflow-y-auto p-4 text-xs">
          <StateNote error={error} task={task} />
          {current?.fromImage === true ? (
            <p className="text-muted-foreground">{t('queue.detail.fromImage')}</p>
          ) : null}
          <RunOutcome
            rejection={rejection}
            failure={current?.failure ?? null}
            message={task?.message ?? null}
            nodes={promptNodes}
            timings={timings}
            label={label}
          />

          {notes.length === 0 ? null : <TaskNotes notes={notes} label={label} />}

          <ModelGroupsSection models={models} />
          <PromptsSection prompts={summary.prompts} label={label} />
          <OutputTextsSection outputs={outputTextsOf(current, promptNodes)} label={label} divided />
          <SettingsSection rows={rows} timed={timings.length > 0} label={label} divided />
        </div>

        <DetailImageDivider />

        <DetailImageColumn images={images} baseUrl={baseUrl} ratio={imageRatio} />
      </div>
    </div>
  );
}

function StateNote({
  error,
  task,
}: {
  readonly error: string | null;
  readonly task: QueueTask | null;
}): React.ReactElement | null {
  const state = task?.state;
  if (state === 'running') {
    return <p className="text-muted-foreground">{t('queue.detail.running')}</p>;
  }
  if (state === 'pending') {
    return <p className="text-muted-foreground">{t('queue.detail.pending')}</p>;
  }
  if (error === null) return null;
  return <p className="text-destructive">{t('queue.detail.fetchFailed', { error })}</p>;
}

function moveByKey(
  event: KeyboardEvent,
  onMove: (direction: number) => void,
  onClose: () => void,
): boolean {
  if (event.target instanceof HTMLInputElement && event.target.type !== 'checkbox') return false;
  if (event.key === 'ArrowLeft') onMove(-1);
  else if (event.key === 'ArrowRight') onMove(1);
  else if (event.key === 'Escape') onClose();
  else return false;
  return true;
}

function promptNodesOf(current: TaskResult | null): Map<string, PromptNode> {
  return current?.nodes
    ? comfyPort().queue.promptNodesOf(current.nodes)
    : new Map<string, PromptNode>();
}

function outputTextsOf(
  current: TaskResult | null,
  promptNodes: ReadonlyMap<string, PromptNode>,
): { readonly text: OutputText; readonly classType: string | null }[] {
  return (current?.texts ?? []).map((text) => ({
    text,
    classType: promptNodes.get(text.nodeId)?.classType ?? null,
  }));
}

function fileKeyOf(file: OutputFileRef): string {
  return `${file.subfolder}/${file.filename}`;
}

function producersOf(
  current: TaskResult | null,
  promptNodes: ReadonlyMap<string, PromptNode>,
  label: NodeLabeler,
): Map<string, string> {
  const producers = new Map<string, string>();
  for (const owner of current?.owners ?? []) {
    const name = label(owner.nodeId, promptNodes.get(owner.nodeId)?.classType ?? null);
    for (const file of owner.files) producers.set(fileKeyOf(file), name);
  }
  return producers;
}

function skippedOf(current: TaskResult | null, live: readonly string[]): readonly string[] {
  return [...live, ...(current?.skipped ?? [])];
}

function outputsOf(current: TaskResult | null, task: QueueTask | null): readonly OutputFileRef[] {
  return current?.outputs.length ? current.outputs : (task?.outputs ?? []);
}
