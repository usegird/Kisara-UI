import type { StateCreator } from 'zustand';

import {
  CHAT_IMAGE_SIZE,
  normalizeChatImageFocus,
  normalizeChatImageSize,
} from '@/store/settings-fields/chat-image';
import { normalizingSetterOf, setterOf } from '@/store/settings-fields/settings-table';
import type { SettingsState } from '@/store/use-settings-store';

type SettingsChatActions = Pick<
  SettingsState,
  | 'setChatComfyBackup'
  | 'setChatComfyTools'
  | 'setChatComfyToolsSkipConfirm'
  | 'setChatPromptEditTools'
  | 'setChatChoiceTool'
  | 'setChatDiceTool'
  | 'setChatDiceWaitSeconds'
  | 'setChatDiceAnimation'
  | 'setSquashSystemMessages'
  | 'setChatMaxMegabytes'
  | 'setChatLogWindow'
  | 'setChatExpression'
  | 'setChatExpressionMethod'
  | 'setChatTabsFirst'
  | 'setTabsWrap'
  | 'setChatImagePlace'
  | 'setChatChoicePlace'
  | 'setChatTemplatesFirst'
  | 'setChatOfferedPlace'
  | 'setChatImageFocus'
  | 'setChatImageSize'
  | 'setChatColumnWidth'
>;

export const createSettingsChatSlice: StateCreator<
  SettingsState,
  [['zustand/persist', unknown]],
  [],
  SettingsChatActions
> = (set) => ({
  setChatComfyBackup: setterOf(set, 'chatComfyBackup'),
  setChatComfyTools: setterOf(set, 'chatComfyTools'),
  setChatComfyToolsSkipConfirm: setterOf(set, 'chatComfyToolsSkipConfirm'),
  setChatPromptEditTools: setterOf(set, 'chatPromptEditTools'),
  setChatChoiceTool: setterOf(set, 'chatChoiceTool'),
  setChatDiceTool: setterOf(set, 'chatDiceTool'),
  setChatDiceWaitSeconds: normalizingSetterOf(set, 'chatDiceWaitSeconds'),
  setChatDiceAnimation: setterOf(set, 'chatDiceAnimation'),
  setSquashSystemMessages: setterOf(set, 'squashSystemMessages'),
  setChatMaxMegabytes: normalizingSetterOf(set, 'chatMaxMegabytes'),
  setChatLogWindow: normalizingSetterOf(set, 'chatLogWindow'),
  setChatExpression: setterOf(set, 'chatExpression'),
  setChatExpressionMethod: setterOf(set, 'chatExpressionMethod'),
  setChatTabsFirst: setterOf(set, 'chatTabsFirst'),
  setTabsWrap: setterOf(set, 'tabsWrap'),
  setChatImagePlace: setterOf(set, 'chatImagePlace'),
  setChatChoicePlace: setterOf(set, 'chatChoicePlace'),
  setChatTemplatesFirst: setterOf(set, 'chatTemplatesFirst'),
  setChatOfferedPlace: setterOf(set, 'chatOfferedPlace'),
  setChatImageFocus: (x, y) =>
    set({
      chatImageFocusX: normalizeChatImageFocus(x),
      chatImageFocusY: normalizeChatImageFocus(y),
    }),
  setChatImageSize: (width, height) =>
    set({
      chatImageWidth: normalizeChatImageSize(width, CHAT_IMAGE_SIZE.width),
      chatImageHeight: normalizeChatImageSize(height, CHAT_IMAGE_SIZE.height),
    }),
  setChatColumnWidth: (side, width) => {
    const value = normalizeChatImageSize(width, CHAT_IMAGE_SIZE.width);
    set(side === 'left' ? { chatLeftWidth: value } : { chatRightWidth: value });
  },
});
