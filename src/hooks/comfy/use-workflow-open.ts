import { useCallback } from 'react';

import { loadBuiltinWorkflow } from '@/graph/builtin-workflows';
import { emptyWorkflow } from '@/graph/normalize';
import type { WorkflowTemplate } from '@/graph/template-filter';
import { workflowDisplayName, workflowFileName } from '@/graph/workflow-name';
import { readOpenedFile, WORKFLOW_FILE_MAX_BYTES } from '@/graph/workflow-source';
import type { FileError } from '@/hooks/comfy/use-workflow-io';
import type { SaveState } from '@/hooks/comfy/use-workflow-save';
import { t } from '@/i18n';
import { downloadText } from '@/lib/download';
import { wholeMegabytes } from '@/lib/file-size';
import { readFileBytes } from '@/lib/read-file';
import type { SavedWorkflow } from '@/port/workflows';
import { formatComfyFailure } from '@/queue/comfy-failure-text';
import { openWorkflow, serializeWorkflow } from '@/store/persist/workflow-file';
import { comfyPort } from '@/store/ports/comfy-port';
import { useDefinitionsStore } from '@/store/use-definitions-store';
import { useGraphStore } from '@/store/use-graph-store';
import { useImageTabsStore } from '@/store/use-image-tabs-store';
import { useTabsStore } from '@/store/use-tabs-store';
import { isLoadedTabLocked } from '@/store/use-workflow-proposal-store';

export interface OpenOptions {
  readonly here?: boolean | undefined;
  readonly confirmed?: boolean | undefined;
}

interface OpenSinks {
  readonly setFileError: (error: FileError | null) => void;
  readonly setSaveState: (state: SaveState) => void;
  readonly setTemplatesOpen: (open: boolean) => void;
  readonly setPendingSwitch: (workflow: SavedWorkflow | null) => void;
}

function openTabOf(path: string, baseUrl: string): string | null {
  const tabs = useTabsStore.getState();
  const found = tabs.tabs.find((tab) => {
    if (tab.kind !== 'workflow') return false;
    const snapshot = tabs.readTab(tab.id);
    return snapshot?.savedPath === path && snapshot.savedOn === baseUrl;
  });
  return found?.id ?? null;
}

function onWorkflowTab(): boolean {
  const { tabs, activeId } = useTabsStore.getState();
  return tabs.some((tab) => tab.id === activeId && tab.kind === 'workflow');
}

async function openReadFile(file: File, baseUrl: string): Promise<FileError | null> {
  const bytes = await readFileBytes(file, WORKFLOW_FILE_MAX_BYTES);
  if (bytes === null) {
    const size = wholeMegabytes(WORKFLOW_FILE_MAX_BYTES);
    return { message: t('common.fileTooLarge', { name: file.name, size }) };
  }
  const { definitions } = useDefinitionsStore.of(baseUrl).getState();
  const opened = readOpenedFile(bytes, definitions);
  const name = workflowDisplayName(file.name.replace(/\.(png|jpe?g|webp)$/i, ''));
  if (opened.kind === 'image') {
    const id = useTabsStore.getState().openImageTab(name);
    useImageTabsStore
      .getState()
      .put(id, { url: URL.createObjectURL(file), texts: [...opened.texts] });
    return null;
  }
  useTabsStore.getState().prepareOpen();
  openWorkflow(opened.source, name);
  return null;
}

function fileErrorOf(file: File, error: unknown): FileError {
  const reason = formatComfyFailure(error);
  return { message: t('comfy.toasts.fileReason', { name: file.name, reason }) };
}

function exportWorkflow(): void {
  const { workflow, name } = useGraphStore.getState();
  if (!workflow) return;

  downloadText(serializeWorkflow(workflow), workflowFileName(name), 'application/json');
}

export function useWorkflowOpen(
  baseUrl: string,
  { setFileError, setSaveState, setTemplatesOpen, setPendingSwitch }: OpenSinks,
): {
  readonly openFile: (file: File | undefined) => Promise<void>;
  readonly openFromServer: (workflow: SavedWorkflow, options?: OpenOptions) => Promise<void>;
  readonly openTemplate: (template: WorkflowTemplate) => Promise<void>;
  readonly openEmpty: () => void;
  readonly exportWorkflow: () => void;
} {
  const openFile = useCallback(
    async (file: File | undefined) => {
      if (!file) return;
      setFileError(null);
      setSaveState({ kind: 'idle' });
      try {
        setFileError(await openReadFile(file, baseUrl));
      } catch (error) {
        setFileError(fileErrorOf(file, error));
      }
    },
    [baseUrl, setFileError, setSaveState],
  );

  const openFromServer = useCallback(
    async (saved: SavedWorkflow, options: OpenOptions = {}) => {
      setFileError(null);
      setSaveState({ kind: 'idle' });
      const open = options.here === true ? openTabOf(saved.path, baseUrl) : null;
      if (open !== null) {
        useTabsStore.getState().selectTab(open);
        return;
      }
      const here = options.here === true && onWorkflowTab();
      const losing = useGraphStore.getState().dirty || isLoadedTabLocked();
      if (here && options.confirmed !== true && losing) {
        setPendingSwitch(saved);
        return;
      }
      try {
        const workflow = await comfyPort().workflows.fetch(baseUrl, saved.path);
        if (!here) useTabsStore.getState().prepareOpen();
        openWorkflow(workflow, saved.name, {
          path: saved.path,
          baseUrl,
        });
      } catch (error) {
        setFileError({ message: formatComfyFailure(error) });
      }
    },
    [baseUrl, setFileError, setPendingSwitch, setSaveState],
  );

  const openTemplate = useCallback(
    async (template: WorkflowTemplate) => {
      setTemplatesOpen(false);
      setFileError(null);
      setSaveState({ kind: 'idle' });
      try {
        const raw = await (loadBuiltinWorkflow(template) ??
          comfyPort().workflows.fetchTemplate(baseUrl, template.name));
        useTabsStore.getState().prepareOpen();
        openWorkflow(raw, template.title);
      } catch (error) {
        setFileError({ message: formatComfyFailure(error) });
      }
    },
    [baseUrl, setFileError, setSaveState, setTemplatesOpen],
  );

  const openEmpty = useCallback((): void => {
    setFileError(null);
    setSaveState({ kind: 'idle' });
    useTabsStore.getState().prepareOpen();
    openWorkflow(emptyWorkflow(), '');
  }, [setFileError, setSaveState]);

  return { openFile, openFromServer, openTemplate, openEmpty, exportWorkflow };
}
