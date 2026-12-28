import { ImagePlus, Smile, UserRound } from 'lucide-react';
import { useState } from 'react';

import { chatImageId } from '@/chat/chat-sources';
import { AvatarExpressionDialog } from '@/components/llm/dialogs/AvatarExpressionDialog';
import { AvatarPickerDialog } from '@/components/llm/dialogs/AvatarPickerDialog';
import { DialogTrigger } from '@/components/ui/dialog';
import { t } from '@/i18n';
import { useChatStore } from '@/store/use-chat-store';

const ICON = `text-muted-foreground hover:text-foreground hover:bg-background/80 inline-flex size-6
  items-center justify-center rounded-sm disabled:pointer-events-none disabled:opacity-40`;

export function AvatarTools({
  chatId,
  move,
}: {
  readonly chatId: string;
  readonly move: React.ReactNode;
}): React.ReactElement {
  const imageId = useChatStore((state) => {
    const chat = state.chats[chatId];
    return chat === undefined ? null : chatImageId(chat);
  });
  const setImage = (next: string | null): void => {
    useChatStore.getState().update(chatId, { imageId: next });
  };
  const stop = (event: React.SyntheticEvent): void => event.stopPropagation();
  const [editing, setEditing] = useState(false);
  return (
    <div className="flex items-center gap-0.5">
      {imageId === null ? null : (
        <button
          type="button"
          className={ICON}
          aria-label={t('llm.expression.open')}
          title={t('llm.expression.open')}
          onMouseDown={stop}
          onTouchStart={stop}
          onKeyDown={stop}
          onClick={() => setEditing(true)}
        >
          <Smile className="size-3.5" aria-hidden />
        </button>
      )}
      {editing && imageId !== null ? (
        <AvatarExpressionDialog
          avatarId={imageId}
          chatId={chatId}
          onClose={() => setEditing(false)}
        />
      ) : null}
      <AvatarPickerDialog
        trigger={
          <DialogTrigger
            className={ICON}
            aria-label={t('llm.image.choose')}
            title={t('llm.image.choose')}
            onMouseDown={stop}
            onTouchStart={stop}
            onKeyDown={stop}
          >
            <ImagePlus className="size-3.5" aria-hidden />
          </DialogTrigger>
        }
        value={imageId ?? ''}
        onPlace={(avatarId) => {
          setImage(avatarId);
        }}
      />
      {move}
    </div>
  );
}

const SETTING_ICON = `text-muted-foreground hover:text-foreground hover:bg-muted inline-flex size-7
  shrink-0 items-center justify-center rounded-md`;

export function AvatarSettingButton({ chatId }: { readonly chatId: string }): React.ReactElement {
  const imageId = useChatStore((state) => {
    const chat = state.chats[chatId];
    return chat === undefined ? null : chatImageId(chat);
  });
  return (
    <AvatarPickerDialog
      trigger={
        <DialogTrigger
          className={SETTING_ICON}
          aria-label={t('llm.image.setting')}
          title={t('llm.image.setting')}
        >
          <UserRound className="size-4" aria-hidden />
        </DialogTrigger>
      }
      value={imageId ?? ''}
      onPlace={(avatarId) => useChatStore.getState().update(chatId, { imageId: avatarId })}
    />
  );
}
