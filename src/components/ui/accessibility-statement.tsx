import { useState } from 'react';

import { AGREEMENT_LINK, DocumentBody, DocumentDialog } from '@/components/ui/document-body';
import { t } from '@/i18n';
import { CONTACT_URL } from '@/lib/deployment';

const ACCESSIBILITY_STATEMENT_DATE = '2026-11-01';

function statementText(): string {
  const body = t('accessibility.body');
  if (CONTACT_URL === null) return body;
  return `${body}\n\n${t('accessibility.feedback', { url: CONTACT_URL })}`;
}

export function AccessibilityStatementRow(): React.ReactElement {
  const [open, setOpen] = useState(false);
  return (
    <li className="flex flex-wrap items-baseline gap-x-2">
      <button type="button" className={AGREEMENT_LINK} onClick={() => setOpen(true)}>
        {t('accessibility.title')}
      </button>
      <DocumentDialog
        id="accessibility-view"
        open={open}
        onOpenChange={setOpen}
        title={t('accessibility.title')}
      >
        <DocumentBody
          text={statementText()}
          footer={t('accessibility.date', { date: ACCESSIBILITY_STATEMENT_DATE })}
        />
      </DocumentDialog>
    </li>
  );
}
