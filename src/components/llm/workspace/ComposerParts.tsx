import { cva } from 'class-variance-authority';
import { FileText, KeyRound, Plug, SendHorizontal, Square, Unplug, X } from 'lucide-react';
import { useState } from 'react';

import { estimateAttachment } from '@/chat/attachment-fit';
import type { Attachment } from '@/chat/types';
import { attachmentLabel } from '@/components/llm/message/attachment-label';
import type { SendState } from '@/components/llm/workspace/use-send-state';
import { t } from '@/i18n';
import { svgDataUrl } from '@/lib/svg-url';
import { useLlmConnectDialogStore } from '@/store/use-llm-connect-dialog-store';

const sendButton = cva(
  `hover:bg-background/60 inline-flex h-6 w-8 items-center justify-center rounded-md
    disabled:opacity-40`,
  {
    variants: {
      state: {
        ready: 'text-tool-active',
        connect: 'text-destructive',
        model: 'text-tool-active',
        key: 'text-tool-active',
        idle: 'text-muted-foreground',
      },
    },
  },
);

const PROMPT_BUTTONS = {
  connect: { Icon: Unplug, label: 'llm.onboarding.title', title: 'llm.chat.cannotSend' },
  model: { Icon: Plug, label: 'llm.modelPicker.title', title: 'llm.chat.chooseModel' },
  key: { Icon: KeyRound, label: 'llm.connection.enterKey', title: 'llm.chat.setKeyFirst' },
} as const;

export function AttachedItems({
  attachments,
  onRemove,
}: {
  readonly attachments: readonly Attachment[];
  readonly onRemove: (index: number) => void;
}): React.ReactElement | null {
  if (attachments.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-3 px-[13px] pt-[13px]">
      {attachments.map((item, index) => {
        const onRemoveClick = (): void => onRemove(index);
        const removeLabel =
          item.kind === 'image'
            ? t('llm.chat.removeImage', { index: index + 1 })
            : t('llm.chat.removeFile', { name: item.name });
        return (
          <li key={item.data} className="relative min-w-0">
            {item.kind === 'image' ? (
              <img
                src={item.data}
                alt={t('llm.chat.attachedImage', { index: index + 1 })}
                title={item.name}
                className="h-16 rounded-md"
              />
            ) : (
              <AttachedFile item={item} />
            )}
            <button
              type="button"
              className="bg-background text-foreground hover:bg-muted absolute -top-1.5 -right-1.5
                      inline-flex size-5 items-center justify-center rounded-full border shadow-sm"
              aria-label={removeLabel}
              title={removeLabel}
              onClick={onRemoveClick}
            >
              <X className="size-3" aria-hidden />
            </button>
          </li>
        );
      })}
      <li className="text-muted-foreground min-w-40 flex-1 self-center text-xs">
        {t('llm.chat.attachNotice')}
      </li>
    </ul>
  );
}

function AttachedFile({ item }: { readonly item: Attachment }): React.ReactElement {
  const [broken, setBroken] = useState(false);
  const label = attachmentLabel(item);
  const svg = broken ? null : svgDataUrl(item.data ?? '');
  const onSvgError = (): void => setBroken(true);
  if (svg !== null) {
    return (
      <img
        src={svg}
        alt={label}
        title={label}
        className="h-16 max-w-56 rounded-md bg-white object-contain"
        onError={onSvgError}
      />
    );
  }
  return (
    <div
      className="bg-background flex h-16 max-w-56 flex-col justify-center gap-0.5 rounded-md border
        px-3 text-xs"
    >
      <span className="flex min-w-0 items-center gap-1.5" title={label}>
        <FileText className="size-3.5 shrink-0" aria-hidden />
        <span className="truncate">{label}</span>
      </span>
      <span className="text-muted-foreground">
        {t('llm.chat.attachedTokens', { count: estimateAttachment(item) })}
      </span>
    </div>
  );
}

export function SendButton({
  streaming,
  sendState,
  empty,
  blocked,
  onStop,
  onSend,
  onChooseModel,
  onSetKey,
}: {
  readonly streaming: boolean;
  readonly sendState: SendState;
  readonly empty: boolean;
  readonly blocked: boolean;
  readonly onStop: () => void;
  readonly onSend: () => void;
  readonly onChooseModel: () => void;
  readonly onSetKey: () => void;
}): React.ReactElement {
  if (streaming) {
    return (
      <button
        type="button"
        className="text-foreground hover:bg-background/60 inline-flex h-6 w-8 items-center
                  justify-center rounded-md"
        aria-label={t('llm.chat.stop')}
        title={t('llm.chat.stop')}
        onClick={onStop}
      >
        <Square className="size-4" aria-hidden />
      </button>
    );
  }
  if (sendState === 'connect' || sendState === 'model' || sendState === 'key') {
    const prompt = PROMPT_BUTTONS[sendState];
    const handlers = {
      connect: () => useLlmConnectDialogStore.getState().open(),
      model: onChooseModel,
      key: onSetKey,
    };
    return (
      <button
        type="button"
        className={sendButton({ state: sendState })}
        aria-label={t(prompt.label)}
        title={t(prompt.title)}
        onClick={handlers[sendState]}
      >
        <prompt.Icon className="size-4" aria-hidden />
      </button>
    );
  }
  const idle = empty || blocked;
  return (
    <button
      type="button"
      className={sendButton({ state: sendState === 'ready' && !idle ? 'ready' : 'idle' })}
      disabled={idle || sendState === 'wait'}
      aria-label={t('llm.chat.send')}
      title={t('llm.chat.send')}
      onClick={onSend}
    >
      <SendHorizontal className="size-4" aria-hidden />
    </button>
  );
}
