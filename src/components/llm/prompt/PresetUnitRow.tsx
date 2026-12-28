import { Save, SaveAll, Trash2 } from 'lucide-react';
import { useState } from 'react';

import { EMPTY_CHARACTER } from '@/chat/card';
import { CARD_FILE_MAX_BYTES } from '@/chat/card-read';
import { characterOf, chatImageId, chatLorebooks } from '@/chat/chat-sources';
import type { CharacterFields, Chat } from '@/chat/types';
import { ActionButton } from '@/components/llm/prompt/PromptItemCard';
import { HistoryCombobox } from '@/components/ui/history-combobox';
import { toastError } from '@/components/ui/toast-manager';
import { t } from '@/i18n';
import { wholeMegabytes } from '@/lib/file-size';
import {
  freePresetName,
  linkCardFile,
  linkPreset,
  resetPrompt,
  setPresetName,
} from '@/store/chat/preset-import';
import { usePresetsStore } from '@/store/use-presets-store';

export interface PresetUnitRowProps {
  readonly chatId: string;
  readonly chat: Chat;
}

const ROW = 'flex min-w-0 items-center gap-2 pl-1';

function pickCardFile(chatId: string): void {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.png,.json,image/png,application/json';
  input.addEventListener('change', () => {
    const file = input.files?.[0];
    if (file === undefined) return;
    void linkCardFile(chatId, file).then((result) => {
      if (result === 'linked') return;
      toastError(
        result === 'too-large'
          ? t('common.fileTooLarge', { name: file.name, size: wholeMegabytes(CARD_FILE_MAX_BYTES) })
          : t('llm.prompt.preset.notCard', { name: file.name }),
      );
    });
  });
  input.click();
}

function fieldsOf(chat: Chat): CharacterFields {
  return characterOf(chat) ?? EMPTY_CHARACTER;
}

export function PresetUnitRow({ chatId, chat }: PresetUnitRowProps): React.ReactElement {
  return (
    <div className={ROW}>
      <div className="min-w-0 flex-1">
        <PresetNameBar
          key={`name:${chat.presetName ?? ''}`}
          chatId={chatId}
          chat={chat}
        />
      </div>
    </div>
  );
}

function PresetNameBar({
  chatId,
  chat,
}: {
  readonly chatId: string;
  readonly chat: Chat;
}): React.ReactElement {
  const presets = usePresetsStore((state) => state.presets);
  const [name, setName] = useState(chat.presetName ?? '');
  const store = usePresetsStore.getState;
  const list = Object.values(presets).sort((a, b) => b.updatedAt - a.updatedAt);
  const trimmed = name.trim();
  const target = list.find((item) => item.name === trimmed) ?? null;

  const choose = (picked: string): void => {
    const found = list.find((item) => item.name === picked);
    if (found !== undefined) linkPreset(chatId, found.id);
  };
  const save = (): void => {
    if (trimmed.length === 0) return;
    if (target === null) {
      store().add(trimmed, fieldsOf(chat), chatImageId(chat), chatLorebooks(chat));
    } else {
      store().update(target.id, trimmed, fieldsOf(chat), {
        imageId: chatImageId(chat),
        lorebooks: chatLorebooks(chat),
      });
    }
    setPresetName(chatId, trimmed);
  };
  const saveAs = (): void => {
    const base = target === null ? trimmed : t('llm.prompt.copyOf', { name: target.name });
    if (base.length === 0) return;
    const created = store().add(
      freePresetName(base),
      fieldsOf(chat),
      chatImageId(chat),
      chatLorebooks(chat),
    );
    setPresetName(chatId, created.name);
  };

  return (
    <div className="flex min-w-0 items-center gap-1">
      <HistoryCombobox
        className="min-w-0 flex-1 text-xs"
        value={name}
        onValueChange={setName}
        onPick={choose}
        onEnter={save}
        items={list.map((item) => item.name)}
        label={t('llm.prompt.preset.nameField')}
        placeholder={t('llm.prompt.preset.choose')}
        actions={[
          {
            label: t('llm.prompt.preset.createNew'),
            onSelect: () => {
              resetPrompt(chatId);
              setName('');
            },
          },
          { label: t('llm.prompt.preset.fromFile'), onSelect: () => pickCardFile(chatId) },
        ]}
      />
      <ActionButton
        label={t('llm.prompt.preset.save')}
        visible
        disabled={trimmed.length === 0}
        onClick={save}
      >
        <Save className="size-3.5" aria-hidden />
      </ActionButton>
      <ActionButton
        label={t('llm.prompt.preset.saveAs')}
        visible
        disabled={trimmed.length === 0}
        onClick={saveAs}
      >
        <SaveAll className="size-3.5" aria-hidden />
      </ActionButton>
      <ActionButton
        label={
          target === null
            ? t('llm.prompt.preset.removeTitle')
            : t('llm.prompt.preset.remove', { name: target.name })
        }
        visible
        disabled={target === null}
        onClick={() => {
          if (target === null) return;
          store().remove(target.id);
          setPresetName(chatId, null);
        }}
      >
        <Trash2 className="size-3.5" aria-hidden />
      </ActionButton>
    </div>
  );
}
