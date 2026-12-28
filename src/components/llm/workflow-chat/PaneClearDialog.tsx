import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { t } from '@/i18n';
import { renewPaneChat } from '@/store/chat/pane-chat';
import { discardProposal } from '@/store/chat/proposal-decide';
import { useWorkflowProposalStore } from '@/store/use-workflow-proposal-store';

export interface PaneClearDialogProps {
  readonly tabId: string;
  readonly open: boolean;
  readonly onClose: () => void;
}

export function PaneClearDialog({
  tabId,
  open,
  onClose,
}: PaneClearDialogProps): React.ReactElement {
  const onConfirm = (): void => {
    onClose();
    if (useWorkflowProposalStore.getState().proposals[tabId] !== undefined) discardProposal(tabId);
    renewPaneChat(tabId);
  };
  return (
    <ConfirmDialog
      open={open}
      title={t('workflowChat.confirmClear.title')}
      description={t('workflowChat.confirmClear.description')}
      confirmLabel={t('common.clearConfirm')}
      onConfirm={onConfirm}
      onCancel={onClose}
    />
  );
}
