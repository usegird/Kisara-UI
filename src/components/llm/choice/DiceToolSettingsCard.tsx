import { DICE_WAIT_SECONDS } from '@/chat/dice-tool';
import { CARD_BODY } from '@/components/llm/side-panel/extension-card';
import { SettingNumberInput } from '@/components/ui/setting-number-input';
import { t } from '@/i18n';
import { useSettingsStore } from '@/store/use-settings-store';

const WAIT_STEP = 0.5;

export function DiceToolSettingsCard(): React.ReactElement {
  const on = useSettingsStore((state) => state.chatDiceTool);
  const wait = useSettingsStore((state) => state.chatDiceWaitSeconds);
  const animation = useSettingsStore((state) => state.chatDiceAnimation);
  const onAnimationToggle = (event: React.ChangeEvent<HTMLInputElement>): void =>
    useSettingsStore.getState().setChatDiceAnimation(event.target.checked);
  const onToggle = (event: React.ChangeEvent<HTMLInputElement>): void =>
    useSettingsStore.getState().setChatDiceTool(event.target.checked);
  return (
    <section className="flex flex-col gap-2 rounded-md border p-2" aria-labelledby="dice-tool">
      <label className="flex items-center gap-1.5 text-sm font-medium">
        <input type="checkbox" checked={on} onChange={onToggle} />
        <span id="dice-tool">{t('llm.extension.diceTool.title')}</span>
      </label>
      <div className={CARD_BODY}>
        <p className="text-muted-foreground text-2xs">{t('llm.extension.diceTool.hint')}</p>
        <label className="flex items-center gap-1.5 text-xs">
          <input type="checkbox" checked={animation} onChange={onAnimationToggle} />
          <span>{t('llm.extension.diceTool.animation')}</span>
        </label>
        <label htmlFor="dice-wait" className="flex items-center gap-1.5 text-xs">
          <span>{t('llm.extension.diceTool.wait')}</span>
          <SettingNumberInput
            id="dice-wait"
            value={wait}
            min={DICE_WAIT_SECONDS.min}
            max={DICE_WAIT_SECONDS.max}
            step={WAIT_STEP}
            ariaLabel={t('llm.extension.diceTool.wait')}
            disabled={!animation}
            onChange={(value) => useSettingsStore.getState().setChatDiceWaitSeconds(value)}
            className="bg-background h-6 w-16 rounded-sm border px-1 text-right text-xs"
          />
        </label>
      </div>
    </section>
  );
}
