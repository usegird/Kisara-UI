import { CARD_BODY } from '@/components/llm/side-panel/extension-card';
import { t } from '@/i18n';
import { useSettingsStore } from '@/store/use-settings-store';

export function ChoiceToolSettingsCard(): React.ReactElement {
  const on = useSettingsStore((state) => state.chatChoiceTool);
  const onToggle = (event: React.ChangeEvent<HTMLInputElement>): void =>
    useSettingsStore.getState().setChatChoiceTool(event.target.checked);
  return (
    <section className="flex flex-col gap-2 rounded-md border p-2" aria-labelledby="choice-tool">
      <label className="flex items-center gap-1.5 text-sm font-medium">
        <input type="checkbox" checked={on} onChange={onToggle} />
        <span id="choice-tool">{t('llm.extension.choiceTool.title')}</span>
      </label>
      <div className={CARD_BODY}>
        <p className="text-muted-foreground text-2xs">{t('llm.extension.choiceTool.hint')}</p>
      </div>
    </section>
  );
}
