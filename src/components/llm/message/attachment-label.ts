import type { Attachment } from '@/chat/types';
import { t } from '@/i18n';

export function attachmentLabel({ name, summarized }: Attachment): string {
  return summarized === true ? t('llm.chat.summarizedName', { name }) : name;
}
