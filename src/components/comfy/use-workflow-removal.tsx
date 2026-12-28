import { useState } from 'react';

import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { toastError, toastSuccess } from '@/components/ui/toast-manager';
import { t } from '@/i18n';
import { guardPress } from '@/lib/press-guard';
import type { SavedWorkflow } from '@/port/workflows';
import { formatComfyFailure } from '@/queue/comfy-failure-text';
import { comfyPort } from '@/store/ports/comfy-port';

interface PendingRemoval {
  readonly baseUrl: string;
  readonly workflow: SavedWorkflow;
}

function warnForeign(path: string): void {
  toastError(t('comfy.list.removeFailed'), t('comfy.list.removeForeign', { path }));
}

export function useWorkflowRemoval(
  baseUrl: string,
  onGone: (path: string) => void,
): {
  readonly removalOf: (workflow: SavedWorkflow) => () => void;
  readonly confirming: boolean;
  readonly dialog: React.ReactElement;
} {
  const [pending, setPending] = useState<PendingRemoval | null>(null);

  const ask = async (workflow: SavedWorkflow): Promise<void> => {
    try {
      const owner = await comfyPort().workflows.ownerOf(baseUrl, workflow.path);
      if (owner === 'own') setPending({ baseUrl, workflow });
      else if (owner === 'foreign') warnForeign(workflow.path);
      else onGone(workflow.path);
    } catch (error) {
      toastError(t('comfy.list.removeFailed'), formatComfyFailure(error));
    }
  };

  const remove = async ({ baseUrl: target, workflow }: PendingRemoval): Promise<void> => {
    try {
      if (!(await comfyPort().workflows.remove(target, workflow.path))) {
        warnForeign(workflow.path);
        return;
      }
      onGone(workflow.path);
      toastSuccess(t('comfy.list.removed'), `workflows/${workflow.path}`);
    } catch (error) {
      toastError(t('comfy.list.removeFailed'), formatComfyFailure(error));
    }
  };

  const onConfirm = (): void => {
    if (pending === null) return;
    setPending(null);
    void remove(pending);
  };

  return {
    removalOf: (workflow) =>
      guardPress(`workflow-remove:${workflow.path}`, () => void ask(workflow)),
    confirming: pending !== null,
    dialog: (
      <ConfirmDialog
        open={pending !== null}
        title={t('comfy.list.removeTitle')}
        description={t('comfy.list.removeDescription', { path: pending?.workflow.path ?? '' })}
        confirmLabel={t('common.delete')}
        onConfirm={onConfirm}
        onCancel={() => setPending(null)}
      />
    ),
  };
}
