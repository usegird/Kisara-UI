import { DICE_WAIT_SECONDS, normalizeDiceWait } from '@/chat/dice-tool';
import { normalizeExpressionMethod } from '@/chat/expression-tool';
import { parseParams } from '@/chat/file';
import { parseUnitLink } from '@/chat/prompt-parse';
import { normalizeSemanticLimit, SEMANTIC_LIMIT } from '@/chat/semantic';
import {
  CHAT_LOG_WINDOW_DEFAULT,
  CHAT_MAX_MB_DEFAULT,
  normalizeChatLogWindow,
  normalizeChatMaxMegabytes,
} from '@/chat/size';
import {
  DEFAULT_SEARCH_ENGINE,
  normalizeContentTokens,
  normalizeSearchEngine,
  normalizeWebCalls,
  WEB_CALLS,
  WEB_CONTENT_TOKENS,
} from '@/chat/web-tools';
import type { ImageSortKey } from '@/graph/image-options';
import {
  DEFAULT_LORA_COPY_FORMAT,
  DEFAULT_MODEL_SORT,
  normalizeModelSort,
} from '@/graph/model-files';
import {
  DEFAULT_SIDE_LIST_WIDTH,
  normalizeDialogLayouts,
  normalizePaneDocks,
  normalizePanePins,
  normalizePaneWidths,
  normalizeSideListWidth,
} from '@/lib/dialog-rect';
import { normalizeFloatingPosition } from '@/lib/floating-position';
import { isUnknownArray, positiveNumber, stringOr } from '@/lib/guards';
import { normalizeThemePreference, THEME_DEFAULT } from '@/lib/theme';
import { DEFAULT_TRACE_LEVELS, parseTraceLevels, storedTraceLevels } from '@/lib/trace';
import { normalizeUrlHistory } from '@/lib/url-history';
import { CARD_HEIGHT_DEFAULT, normalizeCardHeight } from '@/store/settings-fields/card-size';
import {
  CHAT_IMAGE_FOCUS,
  CHAT_IMAGE_SIZE,
  normalizeChatChoicePlace,
  normalizeChatImageFocus,
  normalizeChatImagePlace,
  normalizeChatImageSize,
} from '@/store/settings-fields/chat-image';
import {
  CHAT_SIDEBAR_WIDTH,
  normalizeChatSidebarWidth,
} from '@/store/settings-fields/chat-sidebar-width';
import {
  DEFAULT_COLUMN_WIDTHS,
  normalizeColumnWidths,
} from '@/store/settings-fields/column-widths';
import {
  DEFAULT_COLUMN_ZOOMS,
  normalizeColumnZooms,
  normalizeZoom,
  ZOOM_DEFAULT,
} from '@/store/settings-fields/column-zoom';
import {
  normalizeRunHistoryLimit,
  RUN_HISTORY_LIMIT_DEFAULT,
} from '@/store/settings-fields/run-history-limit';
import {
  DEFAULT_SAFEGUARDS,
  normalizeSafeguards,
  safeguardOverrides,
} from '@/store/settings-fields/safeguards';
import {
  DEFAULT_SIDE_PANEL_HEIGHT,
  normalizeSidePanelHeight,
} from '@/store/settings-fields/side-panel-height';
import {
  normalizeSlideshowSeconds,
  SLIDESHOW_SECONDS_DEFAULT,
} from '@/store/settings-fields/slideshow';
import { DEFAULT_SPLIT_RATIO, normalizeSplitRatio } from '@/store/settings-fields/split-ratio';
import { DEFAULT_VIEWER_GRID, normalizeViewerGrid } from '@/store/settings-fields/viewer-grid';
import type { SettingsState } from '@/store/use-settings-store';

type PersistedSettings = Omit<
  {
    [
      K in keyof SettingsState as SettingsState[K] extends (...args: never[]) => unknown ? never : K
    ]: SettingsState[K];
  },
  'clientId'
>;
export type PersistedKey = keyof PersistedSettings;

interface SettingsField<T> {
  readonly initial: T;
  readonly read: (raw: unknown) => T;
  readonly store?: (value: T) => unknown;
}

const isTrue = (raw: unknown): boolean => raw === true;
const isNotFalse = (raw: unknown): boolean => raw !== false;
const textOf = (raw: unknown): string => stringOr(raw);

const SETTINGS_FIELDS: { readonly [K in PersistedKey]: SettingsField<PersistedSettings[K]> } = {
  baseUrl: { initial: '', read: textOf },
  baseUrlHistory: { initial: [], read: normalizeUrlHistory },
  llmComfyBaseUrl: { initial: '', read: textOf },
  llmUrlHistory: { initial: [], read: normalizeUrlHistory },
  showControlNodes: { initial: false, read: isTrue },
  showUnlinkedNodes: { initial: false, read: isTrue },
  showPassedLines: { initial: false, read: isTrue },
  outputSaveFormat: { initial: '', read: textOf },
  imageSortKey: {
    initial: 'name',
    read: (raw: unknown): ImageSortKey => (raw === 'modified' ? 'modified' : 'name'),
  },
  theme: { initial: THEME_DEFAULT, read: normalizeThemePreference },
  columnWidths: { initial: DEFAULT_COLUMN_WIDTHS, read: normalizeColumnWidths },
  columnZooms: { initial: DEFAULT_COLUMN_ZOOMS, read: normalizeColumnZooms },
  narrowZoom: { initial: ZOOM_DEFAULT, read: normalizeZoom },
  modelCardHeight: { initial: CARD_HEIGHT_DEFAULT, read: normalizeCardHeight },
  modelSort: { initial: DEFAULT_MODEL_SORT, read: normalizeModelSort },
  imageSortAscending: { initial: true, read: isNotFalse },
  loraCopyFormat: {
    initial: DEFAULT_LORA_COPY_FORMAT,
    read: (raw) => stringOr(raw, DEFAULT_LORA_COPY_FORMAT),
  },
  tagSourcesOff: { initial: [], read: normalizeDictionaryIds },
  recordRunHistory: { initial: false, read: isTrue },
  runHistoryLimit: { initial: RUN_HISTORY_LIMIT_DEFAULT, read: normalizeRunHistoryLimit },
  safeguards: { initial: DEFAULT_SAFEGUARDS, read: normalizeSafeguards, store: safeguardOverrides },
  controlPosition: { initial: null, read: normalizeFloatingPosition },
  viewerGrid: { initial: DEFAULT_VIEWER_GRID, read: normalizeViewerGrid },
  slideshowSeconds: { initial: SLIDESHOW_SECONDS_DEFAULT, read: normalizeSlideshowSeconds },
  taskDetailImageRatio: { initial: DEFAULT_SPLIT_RATIO, read: normalizeSplitRatio },
  dialogLayouts: { initial: {}, read: normalizeDialogLayouts },
  nodeSearchListWidth: { initial: DEFAULT_SIDE_LIST_WIDTH, read: normalizeSideListWidth },
  dialogPaneWidths: { initial: {}, read: normalizePaneWidths },
  dialogPaneDocks: { initial: {}, read: normalizePaneDocks },
  dialogPanePins: { initial: {}, read: normalizePanePins },
  sidePanelDock: { initial: 'right', read: (raw) => (raw === 'bottom' ? 'bottom' : 'right') },
  sidePanelHeight: { initial: DEFAULT_SIDE_PANEL_HEIGHT, read: normalizeSidePanelHeight },
  sidePanelCollapsed: { initial: false, read: isTrue },
  chatSidebarWidth: { initial: CHAT_SIDEBAR_WIDTH.initial, read: normalizeChatSidebarWidth },
  chatSidebarCollapsed: { initial: false, read: isTrue },
  chatComfyBackup: { initial: false, read: isTrue },
  chatComfyTools: { initial: false, read: isTrue },
  chatComfyToolsSkipConfirm: { initial: false, read: isTrue },
  chatPromptEditTools: { initial: false, read: isTrue },
  chatChoiceTool: { initial: false, read: isTrue },
  chatDiceTool: { initial: false, read: isTrue },
  chatDiceAnimation: { initial: false, read: isTrue },
  chatDiceWaitSeconds: { initial: DICE_WAIT_SECONDS.initial, read: normalizeDiceWait },
  squashSystemMessages: { initial: false, read: isTrue },
  chatMaxMegabytes: { initial: CHAT_MAX_MB_DEFAULT, read: normalizeChatMaxMegabytes },
  chatLogWindow: { initial: CHAT_LOG_WINDOW_DEFAULT, read: normalizeChatLogWindow },
  webSearchOn: { initial: false, read: isTrue },
  webSearchEngine: { initial: DEFAULT_SEARCH_ENGINE, read: normalizeSearchEngine },
  webSearchMaxCalls: { initial: WEB_CALLS.initial, read: normalizeWebCalls },
  webFetchMaxTokens: { initial: WEB_CONTENT_TOKENS.initial, read: normalizeContentTokens },
  loreSemantic: { initial: false, read: isTrue },
  loreSemanticLimit: { initial: SEMANTIC_LIMIT.initial, read: normalizeSemanticLimit },
  traceLevels: { initial: DEFAULT_TRACE_LEVELS, read: parseTraceLevels, store: storedTraceLevels },
  embeddingModel: { initial: '', read: textOf },
  llmProfileId: { initial: null, read: (raw) => stringOr(raw, null) },
  llmModel: { initial: '', read: textOf },
  llmParams: { initial: {}, read: parseParams },
  llmSystemPrompt: { initial: '', read: textOf },
  llmSystemTemplate: { initial: null, read: parseUnitLink },
  chatExpression: { initial: false, read: isTrue },
  chatExpressionMethod: { initial: 'tool', read: normalizeExpressionMethod },
  chatTabsFirst: { initial: true, read: isNotFalse },
  tabsWrap: { initial: false, read: isTrue },
  announcementReadId: { initial: 0, read: (raw) => positiveNumber(raw) ?? 0 },
  chatImagePlace: { initial: 'right', read: normalizeChatImagePlace },
  chatChoicePlace: { initial: 'right', read: normalizeChatChoicePlace },
  chatTemplatesFirst: { initial: false, read: isTrue },
  chatOfferedPlace: { initial: 'right', read: normalizeChatChoicePlace },
  chatLeftWidth: {
    initial: CHAT_IMAGE_SIZE.width,
    read: (raw) => normalizeChatImageSize(raw, CHAT_IMAGE_SIZE.width),
  },
  chatRightWidth: {
    initial: CHAT_IMAGE_SIZE.width,
    read: (raw) => normalizeChatImageSize(raw, CHAT_IMAGE_SIZE.width),
  },
  chatImageWidth: {
    initial: CHAT_IMAGE_SIZE.width,
    read: (raw) => normalizeChatImageSize(raw, CHAT_IMAGE_SIZE.width),
  },
  chatImageHeight: {
    initial: CHAT_IMAGE_SIZE.height,
    read: (raw) => normalizeChatImageSize(raw, CHAT_IMAGE_SIZE.height),
  },
  chatImageFocusX: { initial: CHAT_IMAGE_FOCUS, read: normalizeChatImageFocus },
  chatImageFocusY: { initial: CHAT_IMAGE_FOCUS, read: normalizeChatImageFocus },
};

const SETTINGS_KEYS = Object.keys(SETTINGS_FIELDS) as PersistedKey[];

export type SettingsSet = (patch: Partial<SettingsState>) => void;

function buildSettings(
  valueOf: <K extends PersistedKey>(key: K) => PersistedSettings[K],
): PersistedSettings {
  const values: Partial<PersistedSettings> = {};
  for (const key of SETTINGS_KEYS) setField(values, key, valueOf(key));
  return values as PersistedSettings;
}

function setField<K extends PersistedKey>(
  values: Partial<PersistedSettings>,
  key: K,
  value: PersistedSettings[K],
): void {
  values[key] = value;
}

export function initialSettings(): PersistedSettings {
  return buildSettings((key) => SETTINGS_FIELDS[key].initial);
}

export function readSettings(saved: Readonly<Record<string, unknown>>): PersistedSettings {
  return buildSettings((key) => SETTINGS_FIELDS[key].read(saved[key]));
}

export function storedSettings(state: SettingsState): Record<string, unknown> {
  const stored: Record<string, unknown> = {};
  for (const key of SETTINGS_KEYS) stored[key] = storedValueOf(state, key);
  return stored;
}

function storedValueOf<K extends PersistedKey>(state: SettingsState, key: K): unknown {
  const field: SettingsField<PersistedSettings[K]> = SETTINGS_FIELDS[key];
  return field.store === undefined ? state[key] : field.store(state[key]);
}

export function setterOf<K extends PersistedKey>(
  set: SettingsSet,
  key: K,
): (value: PersistedSettings[K]) => void {
  return (value) => {
    const patch: Partial<PersistedSettings> = {};
    setField(patch, key, value);
    set(patch);
  };
}

export function normalizingSetterOf<K extends PersistedKey>(
  set: SettingsSet,
  key: K,
): (value: unknown) => void {
  const field: SettingsField<PersistedSettings[K]> = SETTINGS_FIELDS[key];
  const assign = setterOf(set, key);
  return (value) => assign(field.read(value));
}

function normalizeDictionaryIds(raw: unknown): string[] {
  if (!isUnknownArray(raw)) return [];
  return [...new Set(raw.filter((item): item is string => typeof item === 'string'))];
}
