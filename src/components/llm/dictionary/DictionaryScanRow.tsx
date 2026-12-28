import { useState } from 'react';

import { DEFAULT_SCAN_DEPTH } from '@/chat/lore';
import { DictionaryNumberField } from '@/components/llm/dictionary/DictionaryNumberField';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { t } from '@/i18n';

export interface ShareState {
  readonly shared: boolean;
  readonly sharing: boolean;
  readonly available: boolean;
  readonly onSharing: (sharing: boolean) => void;
}

function scanDepthOf(text: string): number {
  const value = Number.parseInt(text, 10);
  return Number.isFinite(value) ? Math.max(0, value) : DEFAULT_SCAN_DEPTH;
}

export function DictionaryScanRow({
  scanDepth,
  onScanDepth,
  share,
}: {
  readonly scanDepth: number;
  readonly onScanDepth: (value: number) => void;
  readonly share: ShareState;
}): React.ReactElement {
  const [confirming, setConfirming] = useState(false);
  return (
    <div className="flex items-center gap-2 max-sm:flex-wrap">
      <span className="text-muted-foreground shrink-0">{t('llm.dictionary.scanDepth')}</span>
      <span className="text-muted-foreground shrink-0">{t('llm.dictionary.scanDepthBefore')}</span>
      <div className="w-14 shrink-0">
        <DictionaryNumberField
          label={t('llm.dictionary.scanDepth')}
          value={scanDepth}
          min={0}
          text={String}
          parse={scanDepthOf}
          onCommit={onScanDepth}
        />
      </div>
      <span className="text-muted-foreground min-w-0">{t('llm.dictionary.scanDepthHint')}</span>
      {share.shared || share.available ? (
        <label className="ml-auto flex shrink-0 items-center gap-1.5">
          <input
            type="checkbox"
            checked={share.shared || share.sharing}
            disabled={share.shared}
            onChange={(event) => {
              if (event.target.checked) setConfirming(true);
              else share.onSharing(false);
            }}
          />
          {t('llm.dictionary.shared')}
        </label>
      ) : null}
      <ConfirmDialog
        open={confirming}
        title={t('llm.prompt.card.promoteTitle')}
        description={t('llm.prompt.card.promoteNotice')}
        confirmLabel={t('llm.prompt.card.promoteConfirm')}
        onConfirm={() => {
          setConfirming(false);
          share.onSharing(true);
        }}
        onCancel={() => setConfirming(false)}
      />
    </div>
  );
}
