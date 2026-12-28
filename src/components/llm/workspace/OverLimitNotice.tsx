import { useTextOverLimit } from '@/hooks/chat/use-draft-fit';
import { t } from '@/i18n';

export interface OverLimitNoticeProps {
  readonly chatId: string;
}

export function OverLimitNotice({ chatId }: OverLimitNoticeProps): React.ReactElement | null {
  if (!useTextOverLimit(chatId)) return null;
  return (
    <p role="status" className="text-caution px-[13px] pb-1.5 text-xs">
      {t('llm.chat.mayExceedLimit')}
    </p>
  );
}
