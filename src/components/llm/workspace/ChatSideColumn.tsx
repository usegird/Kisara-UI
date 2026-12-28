import { sideColumn, sideColumnBody } from '@/components/llm/workspace/chat-image-style';
import { ColumnDivider } from '@/components/ui/column-divider';
import { t } from '@/i18n';
import { useSettingsStore } from '@/store/use-settings-store';

const COLUMN_KEY = 'chatSide';

export function ChatSideColumn({
  place,
  choices,
  avatar,
}: {
  readonly place: 'left' | 'right';
  readonly choices: React.ReactNode;
  readonly avatar: React.ReactNode;
}): React.ReactElement {
  const width = useSettingsStore((state) =>
    place === 'left' ? state.chatLeftWidth : state.chatRightWidth,
  );
  const onResize = (_column: string, delta: number): void => {
    useSettingsStore.getState().setChatColumnWidth(place, width + delta);
  };
  return (
    <aside className={sideColumn({ place })}>
      <div className="pointer-events-auto flex">
        <ColumnDivider
          column={COLUMN_KEY}
          label={t('llm.image.sideColumn')}
          width={width}
          side={place === 'left' ? 'left' : 'right'}
          onResize={onResize}
        />
      </div>
      <div className={sideColumnBody({ place })}>
        {choices}
        <div className="flex min-h-0 flex-1 flex-col justify-end">{avatar}</div>
      </div>
    </aside>
  );
}
