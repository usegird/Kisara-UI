import { ChoiceCard } from '@/components/llm/choice/ChoiceCard';
import { useChoices } from '@/components/llm/choice/use-choices';
import { t } from '@/i18n';

export function ChoiceStartCards({ chatId }: { readonly chatId: string }): React.ReactElement {
  const choices = useChoices(chatId);
  return (
    <ul className="flex flex-wrap justify-center gap-2" aria-label={t('llm.choice.templates')}>
      {choices.root.map((choice) => (
        <li key={choice.key} className="min-w-0">
          <ChoiceCard
            look="card"
            label={choices.label(choice)}
            icon={choice.icon}
            description={choice.description}
            disabled={!choices.enabled(choice)}
            onClick={() => choices.run(choice)}
          />
        </li>
      ))}
    </ul>
  );
}
