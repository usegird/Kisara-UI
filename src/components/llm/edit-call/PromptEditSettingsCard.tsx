import { CARD_BODY } from '@/components/llm/side-panel/extension-card';
import { t } from '@/i18n';
import { useSettingsStore } from '@/store/use-settings-store';

export function PromptEditSettingsCard(): React.ReactElement {
  const on = useSettingsStore((state) => state.chatPromptEditTools);
  const settings = useSettingsStore.getState();
  return (
    <section className="flex flex-col gap-2 rounded-md border p-2" aria-labelledby="prompt-edit">
      <label className="flex items-center gap-1.5 text-sm font-medium">
        <input
          type="checkbox"
          checked={on}
          onChange={(event) => settings.setChatPromptEditTools(event.target.checked)}
        />
        <span id="prompt-edit">{t('llm.extension.edit.title')}</span>
      </label>
      <div className={CARD_BODY}>
        <p className="text-muted-foreground text-2xs">{t('llm.extension.edit.hint')}</p>
      </div>
    </section>
  );
}
