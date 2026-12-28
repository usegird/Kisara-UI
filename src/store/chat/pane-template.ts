import { consultGreeting } from '@/chat/consult-text';
import { paneContextText, type PaneTemplate } from '@/chat/pane-templates';
import {
  LOOKUP_SCOPES,
  NO_LOOKUP_SCOPES,
  type LookupScope,
  type LookupScopes,
} from '@/graph/workflow-edit/scopes';
import { t } from '@/i18n';
import { ensurePaneChat } from '@/store/chat/pane-chat';
import { useChatPaneStore } from '@/store/use-chat-pane-store';
import { useChatStore } from '@/store/use-chat-store';

const TEMPLATE_SCOPES: Readonly<Record<PaneTemplate, LookupScopes>> = {
  blank: NO_LOOKUP_SCOPES,
  editFlow: { ...NO_LOOKUP_SCOPES, flow: true, definitions: true, models: true },
  consultPrompt: { ...NO_LOOKUP_SCOPES, flow: true, values: true },
};

const SCOPE_NAMES: Readonly<Record<LookupScope, string>> = {
  flow: 'workflow of this tab',
  otherTabs: 'other tabs',
  values: 'long text values',
  definitions: 'node definitions',
  models: 'model names',
};

const EDIT_TOOLS_NAME = 'edit tools';

export function startPaneTemplate(tabId: string, template: PaneTemplate): void {
  const chatId = ensurePaneChat(tabId);
  const scopes = TEMPLATE_SCOPES[template];
  const pane = useChatPaneStore.getState();
  pane.setScopes(tabId, scopes);
  pane.setEditing(tabId, template !== 'blank');
  const { chats, removeMessage, respondWith } = useChatStore.getState();
  if (template === 'blank') {
    for (const { id } of chats[chatId]?.messages ?? []) removeMessage(chatId, id);
    return;
  }
  const boxes = [
    { label: t('workflowChat.tools.edit'), name: EDIT_TOOLS_NAME, on: true },
    ...LOOKUP_SCOPES.map((scope) => ({
      label: t(`workflowChat.scopes.${scope}`),
      name: SCOPE_NAMES[scope],
      on: scopes[scope],
    })),
  ];
  const visible = t(`workflowChat.template.${template}.greeting`);
  respondWith(chatId, [consultGreeting(visible, paneContextText(template, boxes))], 0, true);
}
