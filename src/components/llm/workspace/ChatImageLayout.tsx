import {
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useShallow } from 'zustand/react/shallow';

import { expressionImageOf } from '@/chat/avatar-expression';
import { shownExpressionOf } from '@/chat/expression-tool';
import { ChoiceSlot } from '@/components/llm/choice/ChoiceSlot';
import { useShownOffered } from '@/components/llm/choice/use-choices';
import { useShownDialogBooks } from '@/components/llm/choice/use-dialog-books';
import { AvatarTools } from '@/components/llm/workspace/AvatarControls';
import {
  columnCount,
  columnsOf,
  dialogPlaceOf,
  type ChatColumns,
} from '@/components/llm/workspace/chat-columns';
import {
  centerOnCursor,
  collision,
  createJumpToZone,
  previewSlotOf,
  type PreviewSlot,
} from '@/components/llm/workspace/chat-image-drag';
import {
  columnWidthStyle,
  forwardWheel,
  sidePad,
  STACKED_DIALOGS,
  STACKED_ROW,
  WHEEL_TO_LOG,
} from '@/components/llm/workspace/chat-image-style';
import {
  ChoicePreview,
  DragCard,
  DropPreview,
  DropZones,
} from '@/components/llm/workspace/ChatImageDrop';
import { BackgroundImage, ImageFrame, MoveGrip } from '@/components/llm/workspace/ChatImageFrame';
import { ChatSideColumn } from '@/components/llm/workspace/ChatSideColumn';
import { useAvatarDrag, type AvatarDrag } from '@/components/llm/workspace/use-avatar-drag';
import { MOUSE_ACTIVATION, TOUCH_ACTIVATION } from '@/components/ui/drag-activation';
import { dragAccessibility } from '@/components/ui/drag-announcements';
import { DragContext } from '@/components/ui/drag-context';
import { useNarrowScreen } from '@/hooks/ui/use-narrow-screen';
import { blobUrl } from '@/lib/blob-url';
import type { ChatImagePlace } from '@/store/settings-fields/chat-image';
import { useAvatarExpressionsStore } from '@/store/use-avatar-expressions-store';
import { useAvatarsStore } from '@/store/use-avatars-store';
import { useChatStore } from '@/store/use-chat-store';
import { useSettingsStore } from '@/store/use-settings-store';

export interface ChatImageLayoutProps {
  readonly chatId: string;
  readonly log: React.ReactNode;
  readonly composer: React.ReactNode;
  readonly after?: React.ReactNode;
}

export function ChatImageLayout({
  chatId,
  log,
  composer,
  after,
}: ChatImageLayoutProps): React.ReactElement {
  const imageId = useChatStore((state) => state.chats[chatId]?.imageId ?? null);
  const image = useShownAvatar(chatId, imageId);
  const place = useSettingsStore((state) => state.chatImagePlace);
  const narrow = useNarrowScreen();
  const choicePlace = dialogPlaceOf(
    useSettingsStore((state) => state.chatChoicePlace),
    narrow,
  );
  const columnWidths = useColumnWidths();
  const choicesShown = useChatStore((state) => state.chats[chatId]?.choiceArea !== undefined);
  const offeredShown = useShownOffered(chatId) !== null;
  const offeredPlace = dialogPlaceOf(
    useSettingsStore((state) => state.chatOfferedPlace),
    narrow,
  );
  const dialogBooks = useShownDialogBooks(chatId, narrow);
  const drag = useAvatarDrag(chatId);
  const sensors = useSensors(
    useSensor(MouseSensor, MOUSE_ACTIVATION),
    useSensor(TouchSensor, TOUCH_ACTIVATION),
    useSensor(KeyboardSensor, { coordinateGetter: createJumpToZone(chatId) }),
  );

  const url = image === null ? null : blobUrl(image);
  const columnsFor = (imagePlace: ChatImagePlace): ChatColumns =>
    columnsOf({
      imagePlace,
      hasImage: url !== null,
      choicePlace,
      choicesShown,
      dialogPlaces: [
        ...dialogBooks.map((book) => book.place),
        ...(offeredShown ? [offeredPlace] : []),
      ],
    });
  const columns = columnsFor(place);
  const avatar = (at: ChatImagePlace): React.ReactElement | null =>
    url === null ? null : (
      <ImageFrame chatId={chatId} url={url} side={at === 'left' || at === 'right'} place={at} />
    );
  const choicesAt = (at: ChatImagePlace): boolean => choicesShown && choicePlace === at;
  const offeredAt = (at: ChatImagePlace): boolean => offeredShown && offeredPlace === at;
  const booksAt = (at: ChatImagePlace): string[] =>
    dialogBooks.filter((book) => book.place === at).map((book) => book.id);
  const dialogsAt = (
    at: ChatImagePlace,
    layout: 'list' | 'wrap',
    shared = false,
  ): React.ReactNode =>
    choicesAt(at) || offeredAt(at) || booksAt(at).length > 0 ? (
      <ChoiceSlot
        chatId={chatId}
        layout={layout}
        shared={shared}
        templates={choicesAt(at)}
        offered={offeredAt(at)}
        books={booksAt(at)}
      />
    ) : null;
  const column = (at: 'left' | 'right'): React.ReactNode => {
    const here = place === at;
    if (!columns[at]) return null;
    const shared = here && url !== null;
    return (
      <ChatSideColumn
        place={at}
        choices={dialogsAt(at, 'list', shared)}
        avatar={here ? avatar(at) : null}
      />
    );
  };
  const stackedAvatar = (at: 'top' | 'aboveInput'): React.ReactNode =>
    place === at && url !== null ? <div className={STACKED_ROW}>{avatar(at)}</div> : null;
  const stackedChoices = (at: 'top' | 'aboveInput'): React.ReactNode =>
    choicesAt(at) || offeredAt(at) || booksAt(at).length > 0 ? (
      <div className={STACKED_DIALOGS}>{dialogsAt(at, 'wrap')}</div>
    ) : null;

  return (
    <DragContext
      sensors={sensors}
      collisionDetection={collision}
      accessibility={dragAccessibility()}
      onDragStart={drag.onDragStart}
      onDragOver={drag.onDragOver}
      onDragCancel={drag.onDragCancel}
      onDragEnd={drag.onDragEnd}
    >
      <div
        className={`relative flex h-full min-h-0 [container-type:size] ${sidePad(columns)}`}
        style={columnWidthStyle(columnWidths, columnCount(columns))}
        onWheel={forwardWheel}
      >
        {column('left')}
        <div className="relative flex min-h-0 min-w-0 flex-1 flex-col [container-type:size]">
          {place === 'background' && url !== null ? (
            <BackgroundImage chatId={chatId} url={url} />
          ) : null}
          <PlacePreview drag={drag} url={url} columnsFor={columnsFor} slot="background" />
          <div className="relative flex min-h-0 flex-1 flex-col">
            <PlacePreview drag={drag} url={url} columnsFor={columnsFor} slot="top" />
            {stackedChoices('top')}
            {stackedAvatar('top')}
            {log}
            {stackedAvatar('aboveInput')}
            {stackedChoices('aboveInput')}
            <PlacePreview drag={drag} url={url} columnsFor={columnsFor} slot="aboveInput" />
            {composer}
            {after}
          </div>
          {place === 'background' ? (
            <div
              className="bottom-column-bottom absolute right-0 z-20 flex flex-col items-end gap-1
                opacity-0 focus-within:opacity-100 hover:opacity-100 pointer-coarse:opacity-75"
              {...{ [WHEEL_TO_LOG]: '' }}
            >
              <div className="bg-background/60 rounded-md p-0.5">
                <AvatarTools chatId={chatId} move={<MoveGrip />} />
              </div>
            </div>
          ) : null}
        </div>
        {column('right')}
        <DropZones shown={drag.dragging !== null} background={drag.dragging === 'avatar'} />
        <PlacePreview drag={drag} url={url} columnsFor={columnsFor} slot="outer" />
      </div>
      {createPortal(
        <DragOverlay dropAnimation={null} modifiers={[centerOnCursor]}>
          {drag.dragging !== null && drag.over === null ? (
            <DragCard url={drag.dragging === 'avatar' ? url : null} size={drag.card} />
          ) : null}
        </DragOverlay>,
        document.body,
      )}
    </DragContext>
  );
}

function PlacePreview({
  drag,
  url,
  columnsFor,
  slot,
}: {
  readonly drag: AvatarDrag;
  readonly url: string | null;
  readonly columnsFor: (imagePlace: ChatImagePlace) => ChatColumns;
  readonly slot: PreviewSlot;
}): React.ReactElement | null {
  const columnWidths = useColumnWidths();
  if (drag.dragging === null || previewSlotOf(drag.target) !== slot) return null;
  if (drag.dragging !== 'avatar') {
    return <ChoicePreview place={drag.target} size={drag.card} shown={drag.over !== null} />;
  }
  const { width, height, focusX, focusY } = drag.frame;
  const after = columnsFor(drag.target);
  const pad = {
    className: sidePad(after),
    style: columnWidthStyle(columnWidths, columnCount(after)),
  };
  return (
    <DropPreview
      key={`${drag.target}:${String(width)}x${String(height)}`}
      place={drag.target}
      url={url}
      width={width}
      height={height}
      focusX={focusX}
      focusY={focusY}
      pad={pad}
      shown={drag.over !== null}
      onMeasure={drag.measure}
    />
  );
}

function useShownAvatar(chatId: string, imageId: string | null): Blob | null {
  const avatar = useAvatarsStore((state) =>
    imageId === null ? undefined : state.avatars[imageId],
  );
  const on = useSettingsStore((state) => state.chatExpression);
  const label = useChatStore((state) => {
    const chat = state.chats[chatId];
    return chat === undefined ? null : shownExpressionOf(chat.messages, chat.expression, on);
  });
  const entry = useAvatarExpressionsStore((state) =>
    imageId === null ? undefined : state.reads[imageId],
  );
  const hash = avatar?.hash;
  const needed = on || label !== null;
  useEffect(() => {
    if (needed && imageId !== null && hash !== undefined) {
      useAvatarExpressionsStore.getState().ensure(imageId);
    }
  }, [needed, imageId, hash]);
  if (avatar === undefined) return null;
  if (!needed || entry?.hash !== avatar.hash || entry.read.kind !== 'ok') return avatar.image;
  return expressionImageOf(entry.read.set, label) ?? avatar.image;
}

function useColumnWidths(): { readonly left: number; readonly right: number } {
  return useSettingsStore(
    useShallow((state) => ({ left: state.chatLeftWidth, right: state.chatRightWidth })),
  );
}
